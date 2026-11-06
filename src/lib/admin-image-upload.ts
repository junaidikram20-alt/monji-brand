'use client';
import {upload} from '@vercel/blob/client';
type Input={purpose:'PRODUCT'|'WEBSITE';operation?:string;altEn?:string;altUr?:string};
type Result={purpose:'PRODUCT';upload:{id:string};sha256:string}|{purpose:'WEBSITE';media:{id:string;url:string;fileName:string;width:number;height:number;altEn:string;altUr:string;managed:boolean}};
const endpoint='/admin/uploads/blob';
const operations=new WeakMap<File,string>();
async function post(body:unknown){const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});const data=await response.json();if(!response.ok)throw Error(data.error||'INVALID_UPLOAD');return data;}
export async function directAdminImage(file:File,input:Input):Promise<Result|null>{
 const sha256=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join(''):'';
 let operation=input.operation||operations.get(file);if(!operation){operation=crypto.randomUUID();operations.set(file,operation);}
 const prepared=await post({action:'prepare',input:{...input,operation,fileName:file.name.slice(0,160),size:file.size,contentType:file.type,sha256}});
 if(prepared.mode==='server')return null;
 if(!prepared.alreadyUploaded)await upload(prepared.pathname,file,{access:'private',handleUploadUrl:endpoint,clientPayload:prepared.ticket,abortSignal:AbortSignal.timeout(120000)});
 return post({action:'finalize',ticket:prepared.ticket});
}
