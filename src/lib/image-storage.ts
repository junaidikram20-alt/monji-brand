import 'server-only';
import {imageUploadLimit} from './image-upload-policy';
import {randomUUID} from 'node:crypto';
import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import type {PrismaClient} from '@/generated/prisma/client';
import {localProductStorage,writeLocalProductImage} from './local-image-storage';
import {blobStorageEnabled,putFinalBlob,readFinalBlob} from './blob-storage';
import {blobKeyPrefix} from './blob-upload-ticket';
export function imageType(bytes:Uint8Array) {
  if(bytes[0]===0x89&&Buffer.from(bytes.slice(1,8)).equals(Buffer.from([0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return 'image/png';
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
  if(Buffer.from(bytes.slice(0,4)).toString()==='RIFF'&&Buffer.from(bytes.slice(8,12)).toString()==='WEBP')return 'image/webp';
  return null;
}
function storage() {
  if(!process.env.S3_ACCESS_KEY_ID||!process.env.S3_SECRET_ACCESS_KEY||!process.env.S3_PUBLIC_BUCKET||!process.env.S3_PRIVATE_BUCKET||process.env.S3_PUBLIC_BUCKET===process.env.S3_PRIVATE_BUCKET)throw new Error('STORAGE_UNAVAILABLE');
  return new S3Client({region:process.env.S3_REGION||'auto',endpoint:process.env.S3_ENDPOINT||undefined,forcePathStyle:process.env.S3_FORCE_PATH_STYLE==='true',credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}});
}
export async function storeImage(db:PrismaClient,file:File,scope:'PRODUCT'|'RECEIPT',orderId?:string) {
  if(file.size<12||file.size>imageUploadLimit())throw new Error('INVALID_UPLOAD');
  const bytes=Buffer.from(await file.arrayBuffer());const type=imageType(bytes);if(!type||type!==file.type)throw new Error('INVALID_UPLOAD');
  const buffer=await sharp(bytes,{limitInputPixels:20000000,animated:false}).rotate().webp({quality:85}).toBuffer().catch(()=>{throw new Error('INVALID_UPLOAD');});
  if(buffer.length>imageUploadLimit())throw new Error('INVALID_UPLOAD');
  const filename=`${randomUUID()}.webp`,key=`${scope.toLowerCase()}/${filename}`;
  if(blobStorageEnabled()){
    const saved=await putFinalBlob(key,buffer,scope==='PRODUCT'?'public':'private');
    return db.storedUpload.create({data:{key:blobKeyPrefix+key,scope,orderId,publicUrl:scope==='PRODUCT'?saved.url:null,mimeType:'image/webp',byteSize:buffer.length}});
  }
  if(scope==='PRODUCT'&&localProductStorage()){
    await writeLocalProductImage(filename,buffer);
    return db.storedUpload.create({data:{key,scope,publicUrl:`/api/product-images/${filename}`,mimeType:'image/webp',byteSize:buffer.length}});
  }
  const client=storage();
  let publicUrl:string|null=null;
  if(scope==='PRODUCT'){const base=new URL(process.env.IMAGE_PUBLIC_BASE_URL||'');if(base.protocol!=='https:'||base.hostname!==process.env.IMAGE_STORAGE_HOST)throw new Error('STORAGE_UNAVAILABLE');publicUrl=`${base.href.replace(/\/$/,'')}/${key}`;}
  await client.send(new PutObjectCommand({Bucket:scope==='PRODUCT'?process.env.S3_PUBLIC_BUCKET:process.env.S3_PRIVATE_BUCKET,Key:key,Body:buffer,ContentType:'image/webp',CacheControl:scope==='PRODUCT'?'public, max-age=31536000, immutable':'private, no-store'}));
  return db.storedUpload.create({data:{key,scope,orderId,publicUrl,mimeType:'image/webp',byteSize:buffer.length}});
}
export async function readReceipt(key:string) {
  if(key.startsWith(blobKeyPrefix)){if(!/^receipt\//.test(key.slice(blobKeyPrefix.length)))throw Error('INVALID_UPLOAD');return readFinalBlob(key);}
  if(!/^receipt\/[a-f0-9-]+\.webp$/.test(key))throw new Error('INVALID_UPLOAD');
  const object=await storage().send(new GetObjectCommand({Bucket:process.env.S3_PRIVATE_BUCKET,Key:key}));
  if(!object.Body)throw new Error('NOT_FOUND');return object.Body.transformToByteArray();
}
