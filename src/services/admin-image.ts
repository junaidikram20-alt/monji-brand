import {createHash} from 'node:crypto';
import type {PrismaClient} from '@/generated/prisma/client';
import {storeImage} from '@/lib/image-storage';
export async function resolveAdminImage(db:PrismaClient,ownerId:string,form:FormData){
 const id=String(form.get('blobUploadId')||''),file=form.get('file'),hasFile=file instanceof File&&file.size>0;
 if(id&&hasFile)throw Error('INVALID_UPLOAD');
 if(id){const {authorizedBlobProduct}=await import('./blob-uploads');return authorizedBlobProduct(db,ownerId,id);}
 if(!hasFile)return {upload:null,sha256:''};
 const sha256=createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex');
 return {upload:await storeImage(db,file,'PRODUCT'),sha256};
}
