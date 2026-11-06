import {handleUpload,type HandleUploadBody} from '@vercel/blob/client';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {blobStorageEnabled,blobTokens,stagedBlobExists} from '@/lib/blob-storage';
import {issueBlobTicket,readBlobTicket,quarantinePath} from '@/lib/blob-upload-ticket';
import {finalizeBlobImage} from '@/services/blob-uploads';
export const runtime='nodejs';
export async function POST(request:Request){
 try{
  // This endpoint receives JSON only. Image bytes go directly to the private store.
  if(!request.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'INVALID_UPLOAD'},{status:400});
  const reader=request.body?.getReader();if(!reader)return Response.json({error:'INVALID_UPLOAD'},{status:400});let size=0;const chunks:Uint8Array[]=[];
  try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>12000)return Response.json({error:'INVALID_UPLOAD'},{status:413});chunks.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const callback=body.type==='blob.upload-completed';
  const owner=callback?null:await requireOwner();
  if(!callback){const origin=request.headers.get('origin');if(!origin||new URL(origin).origin!==new URL(process.env.BETTER_AUTH_URL||'').origin)throw Error('UNAUTHORIZED');}
  if(body.action==='prepare'){
   if(!blobStorageEnabled())return Response.json({mode:'server'},{headers:{'Cache-Control':'no-store'}});
   blobTokens();const ticket=issueBlobTicket(owner!.id,body.input),parsed=readBlobTicket(ticket,owner!.id);
   const completed=await getDb().auditLog.findFirst({where:{adminId:owner!.id,action:'BLOB_IMAGE_FINALIZED',entityId:parsed.operation},select:{id:true}});
   const alreadyUploaded=!!completed||await stagedBlobExists(quarantinePath(parsed));
   return Response.json({mode:'blob',ticket,pathname:quarantinePath(parsed),alreadyUploaded},{headers:{'Cache-Control':'no-store'}});
  }
  if(!blobStorageEnabled())throw Error('STORAGE_UNAVAILABLE');
  if(body.action==='finalize')return Response.json(await finalizeBlobImage(getDb(),owner!.id,String(body.ticket||'')),{headers:{'Cache-Control':'no-store'}});
  if(body.type!=='blob.generate-client-token'&&!callback)throw Error('INVALID_UPLOAD');
  const result=await handleUpload({request,body:body as HandleUploadBody,token:blobTokens().privateToken,onBeforeGenerateToken:async(pathname,payload)=>{
   const current=await requireOwner(),ticket=readBlobTicket(payload||'',current.id);if(pathname!==quarantinePath(ticket))throw Error('INVALID_UPLOAD');
   return {allowedContentTypes:[ticket.contentType],maximumSizeInBytes:ticket.size,validUntil:ticket.expires,addRandomSuffix:false,allowOverwrite:false};
  }});
  // SDK verifies callback signatures; callbacks never create image/database records.
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch(error){const message=error instanceof Error?error.message:'';const unauthorized=['UNAUTHORIZED','MFA_REQUIRED'].includes(message);return Response.json({error:unauthorized?'UNAUTHORIZED':message==='STORAGE_UNAVAILABLE'?'STORAGE_UNAVAILABLE':'INVALID_UPLOAD'},{status:unauthorized?401:400,headers:{'Cache-Control':'no-store'}});}
}
