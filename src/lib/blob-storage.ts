import 'server-only';
import {get,head,put,del,BlobNotFoundError} from '@vercel/blob';
import {imageUploadLimit} from './image-upload-policy';
import {blobFinalPath} from './blob-upload-ticket';
export function blobTokens(){const publicToken=process.env.BLOB_READ_WRITE_TOKEN,privateToken=process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;if(!publicToken||!privateToken||publicToken===privateToken)throw Error('STORAGE_UNAVAILABLE');return {publicToken,privateToken};}
export const blobStorageEnabled=()=>process.env.IMAGE_STORAGE_DRIVER==='vercel-blob';
export async function stagedBlobExists(pathname:string){
 if(!/^quarantine\/(product|website)\/[a-f0-9-]{36}$/.test(pathname))throw Error('INVALID_UPLOAD');
 try{await head(pathname,{token:blobTokens().privateToken});return true;}catch(error){if(error instanceof BlobNotFoundError)return false;throw error;}
}
export async function readBlobBytes(pathname:string,access:'private'|'public'){
 const tokens=blobTokens(),object=await get(pathname,{access,token:access==='private'?tokens.privateToken:tokens.publicToken,useCache:false});
 if(!object||object.statusCode!==200||object.blob.size>imageUploadLimit())throw Error('INVALID_UPLOAD');
 const reader=object.stream.getReader(),parts:Uint8Array[]=[];let size=0;
 try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>imageUploadLimit())throw Error('INVALID_UPLOAD');parts.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
 return {bytes:Buffer.concat(parts),contentType:object.blob.contentType,pathname:object.blob.pathname};
}
export async function publicBlobInfo(key:string){const pathname=blobFinalPath(key);if(pathname.startsWith('receipt/'))throw Error('INVALID_UPLOAD');return head(pathname,{token:blobTokens().publicToken});}
export async function readFinalBlob(key:string){const pathname=blobFinalPath(key);return (await readBlobBytes(pathname,pathname.startsWith('receipt/')?'private':'public')).bytes;}
export async function deleteFinalWebsiteBlob(key:string){const pathname=blobFinalPath(key);if(!pathname.startsWith('website/'))throw Error('CMS_MEDIA');await del(pathname,{token:blobTokens().publicToken});}
export async function putFinalBlob(pathname:string,data:Buffer,access:'public'|'private'){
 const tokens=blobTokens(),token=access==='private'?tokens.privateToken:tokens.publicToken;
 try{const existing=await head(pathname,{token});const stored=await readBlobBytes(pathname,access);if(!stored.bytes.equals(data)||existing.contentType!=='image/webp')throw Error('INVALID_UPLOAD');return existing;}
 catch(error){if(!(error instanceof BlobNotFoundError))throw error;}
 return put(pathname,data,{access,token,contentType:'image/webp',addRandomSuffix:false,allowOverwrite:false,cacheControlMaxAge:31536000});
}
