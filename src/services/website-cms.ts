import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {imageUploadLimit} from '@/lib/image-upload-policy';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import type {Prisma,PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner,audit} from './transaction';
import {defaultDocument,documentImages,pageSlugs,validateDocument,withCollectionImages,type PageSlug,type PageDocument} from '@/lib/cms';
const json=(doc:PageDocument)=>doc as unknown as Prisma.InputJsonValue;
const lock=async(tx:Prisma.TransactionClient)=>{await tx.$queryRaw`SELECT pg_advisory_xact_lock(731104221)::text`;};
// Import references and measured dimensions; never copy product media into this library.
export async function initializeWebsiteCms(db:PrismaClient,owner:string){
  return serializable(db,async tx=>{await assertOwner(tx,owner);await lock(tx);
    const [copy,assets,categories]=await Promise.all([tx.websiteContent.findMany(),tx.websiteAsset.findMany(),tx.category.findMany({where:{isActive:true,archivedAt:null},select:{id:true,slug:true,nameEn:true,nameUr:true}})]);
    for(const slug of pageSlugs){let doc=defaultDocument(slug,copy,assets);if(slug==='home')doc=withCollectionImages(doc,categories);await tx.websitePage.upsert({where:{slug},create:{slug,draft:json(doc),published:json(doc)},update:{}});}
    // A newly created real category already has a public fallback image. Import
    // that same reference without overwriting any owner's existing selection.
    const home=await tx.websitePage.findUniqueOrThrow({where:{slug:'home'}}),draft=withCollectionImages(validateDocument('home',home.draft),categories),published=withCollectionImages(validateDocument('home',home.published),categories);
    if(!isDeepStrictEqual(draft,home.draft)||!isDeepStrictEqual(published,home.published))await tx.websitePage.update({where:{slug:'home'},data:{draft:json(draft),published:json(published),version:{increment:1}}});
    const pages=await tx.websitePage.findMany();
    const images=[...pages.flatMap(p=>documentImages(validateDocument(p.slug as PageSlug,p.published))),...pageSlugs.flatMap(slug=>documentImages(slug==='home'?withCollectionImages(defaultDocument(slug),categories):defaultDocument(slug)))];
    const known=new Set((await tx.websiteMedia.findMany({select:{url:true}})).map(media=>media.url));
    for(const image of images){
      if(known.has(image.url))continue;
      let width=0,height=0,byteSize=0;
      if(image.url.startsWith('/images/')&&!image.url.includes('..')){const root=resolve('public'),path=resolve(root,'.'+image.url);if(path.startsWith(root+sep)){try{const bytes=await readFile(path),meta=await sharp(bytes).metadata();width=meta.width||0;height=meta.height||0;byteSize=bytes.length;}catch{/* Existing missing files remain visible as references in the editor. */}}}
      await tx.websiteMedia.upsert({where:{url:image.url},create:{url:image.url,fileName:image.url.split('/').at(-1)||'Existing website image',width,height,byteSize,altEn:image.alt.en,altUr:image.alt.ur},update:{}});
      known.add(image.url);
    }
    return pages;
  });
}
async function checkMedia(tx:Prisma.TransactionClient,doc:PageDocument){
  const categories=Object.keys(doc.images).filter(key=>key.startsWith('collection:')).map(key=>key.slice(11));
  if(categories.length!==await tx.category.count({where:{id:{in:categories}}}))throw new Error('CMS_INVALID');
  const urls=[...new Set(documentImages(doc).map(i=>i.url))];
  const media=await tx.websiteMedia.findMany({where:{url:{in:urls},deletedAt:null}});
  if(media.length!==urls.length)throw new Error('CMS_MEDIA');
}
export async function savePage(db:PrismaClient,owner:string,slug:PageSlug,raw:unknown,version:number,mode:'draft'|'publish'|'restore'|'defaults',confirmed=false){
  if(!pageSlugs.includes(slug)||!Number.isSafeInteger(version)||version<1)throw new Error('CMS_INVALID');
  const doc=validateDocument(slug,raw);
  if(mode==='publish'&&!confirmed)throw new Error('CMS_CONFIRM');
  return serializable(db,async tx=>{await assertOwner(tx,owner);await lock(tx);
    const current=await tx.websitePage.findUniqueOrThrow({where:{slug}});
    if(current.version!==version)throw new Error('CMS_STALE');
    let next=mode==='restore'?validateDocument(slug,current.previous??current.published):mode==='defaults'?defaultDocument(slug):doc;
    if(slug==='home'){const categories=await tx.category.findMany({where:{isActive:true,archivedAt:null},select:{id:true,slug:true,nameEn:true,nameUr:true}});next=withCollectionImages(next,categories);}
    await checkMedia(tx,next);
    const published=mode==='publish';
    const row=await tx.websitePage.update({where:{slug},data:{draft:json(next),version:{increment:1},...(published?{previous:current.published as Prisma.InputJsonValue,published:json(next),publishedAt:new Date()}:{} )}});
    await audit(tx,owner,published?'WEBSITE_PUBLISHED':'WEBSITE_DRAFT_SAVED','WebsitePage',slug);return row;
  });
}
export async function addWebsiteMedia(db:PrismaClient,owner:string,file:File,altEn:string,altUr:string,operation?:string){
  await assertOwner(db,owner);
  const alt=z.object({altEn:z.string().trim().min(1).max(300),altUr:z.string().trim().min(1).max(300)}).parse({altEn,altUr});
  if(operation)z.uuid().parse(operation);
  if(file.size>imageUploadLimit())throw Error('CMS_UPLOAD');
  const operationKey=operation?createHash('sha256').update(`${owner}:${operation}`).digest('hex'):null;
  const fingerprint=operationKey?createHash('sha256').update(Buffer.from(await file.arrayBuffer())).update(JSON.stringify(alt)).digest('hex'):null;
  async function previous(tx:Prisma.TransactionClient){if(!operationKey)return null;const entry=await tx.auditLog.findFirst({where:{action:'WEBSITE_UPLOAD_OPERATION',entityId:operationKey}});if(!entry)return null;const metadata=entry.metadata as {mediaId?:string;fingerprint?:string};if(metadata?.fingerprint!==fingerprint||!metadata.mediaId)throw Error('CMS_INVALID');return tx.websiteMedia.findUniqueOrThrow({where:{id:metadata.mediaId,deletedAt:null}});}
  const prior=await previous(db);if(prior)return prior;
  const {uploadWebsiteImage,deleteWebsiteObject}=await import('@/lib/website-media-storage');const uploaded=await uploadWebsiteImage(file);
  try{const result=await serializable(db,async tx=>{await assertOwner(tx,owner);await lock(tx);const prior=await previous(tx);if(prior)return {media:prior,reused:true};const media=await tx.websiteMedia.create({data:{...uploaded,...alt,managed:true}});await audit(tx,owner,'WEBSITE_MEDIA_UPLOADED','WebsiteMedia',media.id);if(operationKey)await tx.auditLog.create({data:{adminId:owner,action:'WEBSITE_UPLOAD_OPERATION',entity:'WebsiteMedia',entityId:operationKey,metadata:{mediaId:media.id,fingerprint}}});return {media,reused:false};});if(result.reused)await deleteWebsiteObject(uploaded.key).catch(()=>console.error('Duplicate new upload cleanup needs retry.'));return result.media;}
  catch(error){await deleteWebsiteObject(uploaded.key).catch(()=>console.error('Unused website upload cleanup needs retry.'));throw error;}
}
export async function removeWebsiteMedia(db:PrismaClient,owner:string,id:string){
  const media=await serializable(db,async tx=>{await assertOwner(tx,owner);await lock(tx);
    const row=await tx.websiteMedia.findUniqueOrThrow({where:{id}});if(!row.managed||!row.key)throw new Error('CMS_BUNDLED');
    const pages=await tx.websitePage.findMany();
    if(pages.some(p=>[p.draft,p.published,p.previous].filter(Boolean).some(doc=>documentImages(validateDocument(p.slug as PageSlug,doc)).some(i=>i.url===row.url)))||await tx.websiteAsset.count({where:{url:row.url}}))throw new Error('CMS_USED');
    await tx.websiteMedia.update({where:{id},data:{deletedAt:new Date()}});await audit(tx,owner,'WEBSITE_MEDIA_REMOVED','WebsiteMedia',id);return row;
  });
  // A tombstone prevents concurrent reuse; failed object removal can safely be retried.
  const {deleteWebsiteObject}=await import('@/lib/website-media-storage');await deleteWebsiteObject(media.key!);
}
