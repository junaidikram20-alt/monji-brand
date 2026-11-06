import {createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {imageUploadLimit} from './image-upload-policy';
export const blobImageInput=z.object({purpose:z.enum(['PRODUCT','WEBSITE']),operation:z.uuid().transform(value=>value.toLowerCase()),fileName:z.string().trim().min(1).max(160),size:z.number().int().min(12),contentType:z.enum(['image/jpeg','image/png','image/webp']),sha256:z.string().regex(/^[a-f0-9]{64}$/),altEn:z.string().trim().max(300).default(''),altUr:z.string().trim().max(300).default('')}).strict();
export const blobTicketSchema=blobImageInput.extend({ownerId:z.string().min(1).max(128),expires:z.number().int()}).strict();
export type BlobTicket=z.infer<typeof blobTicketSchema>;
function secret(){const value=process.env.BETTER_AUTH_SECRET;if(!value||value.length<32)throw Error('STORAGE_UNAVAILABLE');return value;}
export function issueBlobTicket(ownerId:string,raw:unknown,now=Date.now()){
 const data=blobImageInput.parse(raw);if(data.size>imageUploadLimit()||(data.purpose==='WEBSITE'&&(!data.altEn||!data.altUr)))throw Error('INVALID_UPLOAD');
 const payload=Buffer.from(JSON.stringify({...data,ownerId,expires:now+5*60*1000})).toString('base64url');
 return `${payload}.${createHmac('sha256',secret()).update('blob-upload-v1:'+payload).digest('base64url')}`;
}
export function readBlobTicket(ticket:string,ownerId?:string,now=Date.now()):BlobTicket{
 if(ticket.length>4000)throw Error('INVALID_UPLOAD');const [payload,signature,extra]=ticket.split('.');if(!payload||!signature||extra)throw Error('INVALID_UPLOAD');
 const expected=createHmac('sha256',secret()).update('blob-upload-v1:'+payload).digest(),actual=Buffer.from(signature,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw Error('INVALID_UPLOAD');
 const data=blobTicketSchema.parse(JSON.parse(Buffer.from(payload,'base64url').toString('utf8')));
 if(data.expires<=now||data.expires>now+5*60*1000||data.size>imageUploadLimit()||(ownerId&&data.ownerId!==ownerId))throw Error('INVALID_UPLOAD');return data;
}
export const quarantinePath=(ticket:BlobTicket)=>`quarantine/${ticket.purpose.toLowerCase()}/${ticket.operation}`;
export const blobKeyPrefix='vercel-blob:';
export function blobFinalPath(key:string){const value=key.slice(blobKeyPrefix.length);if(!key.startsWith(blobKeyPrefix)||!/^(product|website|receipt)\/[a-f0-9-]{36}\.webp$/.test(value))throw Error('INVALID_UPLOAD');return value;}
