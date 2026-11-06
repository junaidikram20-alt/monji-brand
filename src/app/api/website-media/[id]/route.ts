import {getDb} from '@/lib/db';
import {readWebsiteObject} from '@/lib/website-media-storage';
import sharp from 'sharp';
import {blobKeyPrefix} from '@/lib/blob-upload-ticket';
import {publicBlobInfo} from '@/lib/blob-storage';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const size=new URL(request.url).searchParams.get('w');if(size&&!['160','320','640'].includes(size))return new Response(null,{status:400});
  const {id}=await params;if(!/^[a-f0-9-]{36}$/.test(id))return new Response(null,{status:404});
  const media=await getDb().websiteMedia.findUnique({where:{id}});
  if(!media?.key||media.deletedAt)return new Response(null,{status:404});
  if(!size&&media.key.startsWith(blobKeyPrefix)){try{return Response.redirect((await publicBlobInfo(media.key)).url,307);}catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});}}
  try{const original=Buffer.from(await readWebsiteObject(media.key)),bytes=size?await sharp(original).resize({width:Number(size),withoutEnlargement:true}).webp({quality:75}).toBuffer():original;return new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});}catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});}
}
