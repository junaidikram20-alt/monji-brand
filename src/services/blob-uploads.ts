import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {del} from '@vercel/blob';
import type {PrismaClient} from '@/generated/prisma/client';
import {blobTokens,readBlobBytes,putFinalBlob} from '@/lib/blob-storage';
import {blobKeyPrefix,quarantinePath,readBlobTicket} from '@/lib/blob-upload-ticket';
import {imageUploadLimit} from '@/lib/image-upload-policy';
import {imageType} from '@/lib/image-storage';
import {assertOwner} from './transaction';
export async function finalizeBlobImage(db:PrismaClient,ownerId:string,signed:string){
 const ticket=readBlobTicket(signed,ownerId),path=quarantinePath(ticket),key=`${blobKeyPrefix}${ticket.purpose==='PRODUCT'?'product':'website'}/${ticket.operation}.webp`;
 const fingerprint=createHash('sha256').update(JSON.stringify({...ticket,expires:0})).digest('hex');
 const result=await db.$transaction(async tx=>{
  // PostgreSQL's advisory lock returns void; execute it without deserializing a row.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`blob-image:${ticket.operation}`}))`;await assertOwner(tx,ownerId);
  const prior=await tx.auditLog.findFirst({where:{adminId:ownerId,action:'BLOB_IMAGE_FINALIZED',entityId:ticket.operation}});
  if(prior){if((prior.metadata as {fingerprint?:string})?.fingerprint!==fingerprint)throw Error('INVALID_UPLOAD');if(ticket.purpose==='PRODUCT')return {purpose:'PRODUCT' as const,upload:await tx.storedUpload.findUniqueOrThrow({where:{id:ticket.operation}}),sha256:ticket.sha256};return {purpose:'WEBSITE' as const,media:await tx.websiteMedia.findUniqueOrThrow({where:{id:ticket.operation,deletedAt:null}})};}
  const original=await readBlobBytes(path,'private');
  if(original.pathname!==path||original.bytes.length!==ticket.size||imageType(original.bytes)!==ticket.contentType||createHash('sha256').update(original.bytes).digest('hex')!==ticket.sha256)throw Error('INVALID_UPLOAD');
  const {data,info}=await sharp(original.bytes,{limitInputPixels:20000000,animated:false}).rotate().webp({quality:ticket.purpose==='WEBSITE'?90:85}).toBuffer({resolveWithObject:true}).catch(()=>{throw Error('INVALID_UPLOAD');});
  if(data.length>imageUploadLimit())throw Error('INVALID_UPLOAD');
  const stored=await putFinalBlob(key.slice(blobKeyPrefix.length),data,'public');
  let value;
  if(ticket.purpose==='PRODUCT')value={purpose:'PRODUCT' as const,upload:await tx.storedUpload.create({data:{id:ticket.operation,key,scope:'PRODUCT',publicUrl:stored.url,mimeType:'image/webp',byteSize:data.length}}),sha256:ticket.sha256};
  else value={purpose:'WEBSITE' as const,media:await tx.websiteMedia.create({data:{id:ticket.operation,key,url:`/api/website-media/${ticket.operation}`,fileName:ticket.fileName.replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,160)||'website.webp',width:info.width,height:info.height,byteSize:data.length,altEn:ticket.altEn,altUr:ticket.altUr,managed:true}})};
  await tx.auditLog.create({data:{adminId:ownerId,action:'BLOB_IMAGE_FINALIZED',entity:ticket.purpose==='PRODUCT'?'StoredUpload':'WebsiteMedia',entityId:ticket.operation,metadata:{fingerprint,sha256:ticket.sha256}}});return value;
 },{isolationLevel:'ReadCommitted',timeout:30000,maxWait:10000});
 try{await del(path,{token:blobTokens().privateToken});}catch{console.error('Private Blob staging cleanup needs retry.');}
 return result;
}
export async function authorizedBlobProduct(db:PrismaClient,ownerId:string,id:string){
 const upload=await db.storedUpload.findUniqueOrThrow({where:{id}});
 const proof=await db.auditLog.findFirst({where:{adminId:ownerId,action:'BLOB_IMAGE_FINALIZED',entity:'StoredUpload',entityId:id}});
 const sha256=(proof?.metadata as {sha256?:string}|null)?.sha256;
 if(upload.scope!=='PRODUCT'||!upload.key.startsWith(blobKeyPrefix)||!upload.publicUrl||!proof||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw Error('INVALID_UPLOAD');return {upload,sha256};
}
