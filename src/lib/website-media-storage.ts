import 'server-only';
import {randomUUID} from 'node:crypto';
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {imageType} from './image-storage';
import {imageUploadLimit} from './image-upload-policy';
import {blobKeyPrefix,blobFinalPath} from './blob-upload-ticket';
import {deleteFinalWebsiteBlob,readFinalBlob,blobStorageEnabled,putFinalBlob} from './blob-storage';
function client(){
  if(!process.env.S3_ACCESS_KEY_ID||!process.env.S3_SECRET_ACCESS_KEY||!process.env.S3_PUBLIC_BUCKET)throw new Error('CMS_STORAGE');
  return new S3Client({region:process.env.S3_REGION||'auto',endpoint:process.env.S3_ENDPOINT||undefined,forcePathStyle:process.env.S3_FORCE_PATH_STYLE==='true',credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}});
}
export async function prepareWebsiteImage(file:File){
  if(file.size<12||file.size>imageUploadLimit())throw new Error('CMS_UPLOAD');
  const bytes=Buffer.from(await file.arrayBuffer()),type=imageType(bytes);
  if(!type||type!==file.type)throw new Error('CMS_UPLOAD');
  try{const {data,info}=await sharp(bytes,{limitInputPixels:20000000,animated:false}).rotate().webp({quality:90}).toBuffer({resolveWithObject:true});if(data.length>imageUploadLimit())throw new Error();return {data,width:info.width,height:info.height};}catch{throw new Error('CMS_UPLOAD');}
}
export async function uploadWebsiteImage(file:File){
  const prepared=await prepareWebsiteImage(file),id=randomUUID(),key=`website/${id}.webp`;
  if(blobStorageEnabled())await putFinalBlob(key,prepared.data,'public');else await client().send(new PutObjectCommand({Bucket:process.env.S3_PUBLIC_BUCKET,Key:key,Body:prepared.data,ContentType:'image/webp'}));
  return {id,key:blobStorageEnabled()?blobKeyPrefix+key:key,url:`/api/website-media/${id}`,fileName:file.name.replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,160)||'website.webp',width:prepared.width,height:prepared.height,byteSize:prepared.data.length};
}
export async function deleteWebsiteObject(key:string){
  if(key.startsWith(blobKeyPrefix))return deleteFinalWebsiteBlob(key);
  if(!/^website\/[a-f0-9-]{36}\.webp$/.test(key))throw new Error('CMS_MEDIA');
  await client().send(new DeleteObjectCommand({Bucket:process.env.S3_PUBLIC_BUCKET,Key:key}));
}
export async function readWebsiteObject(key:string){
  if(key.startsWith(blobKeyPrefix)){if(!blobFinalPath(key).startsWith('website/'))throw Error('CMS_MEDIA');return readFinalBlob(key);}
  if(!/^website\/[a-f0-9-]{36}\.webp$/.test(key))throw new Error('CMS_MEDIA');
  const object=await client().send(new GetObjectCommand({Bucket:process.env.S3_PUBLIC_BUCKET,Key:key}));
  if(!object.Body)throw new Error('CMS_MEDIA');return object.Body.transformToByteArray();
}
