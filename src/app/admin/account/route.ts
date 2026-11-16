import {requireOwner} from '@/lib/auth';
import {AccountSecurityError,manageOwnerAccount} from '@/services/account-security';

export async function POST(request:Request){
  const responseHeaders=new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
  const reply=(data:object,status:number)=>Response.json(data,{status,headers:responseHeaders});
  // Explicit same-origin protection also covers deployments without split hosts.
  const origin=request.headers.get('origin');let expectedOrigin:string;
  try{expectedOrigin=new URL(process.env.BETTER_AUTH_URL||request.url).origin;}catch{return reply({error:'REAUTH_REQUIRED'},403);}
  if(!origin||origin!==expectedOrigin||request.headers.get('sec-fetch-site')==='cross-site')return reply({error:'REAUTH_REQUIRED'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length')||0)>8192)return reply({error:'INVALID_INPUT'},400);
  try{
    const owner=await requireOwner();
    const reader=request.body?.getReader();if(!reader)return reply({error:'INVALID_INPUT'},400);
    const chunks:Uint8Array[]=[];let size=0;
    try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>8192){await reader.cancel();return reply({error:'INVALID_INPUT'},400);}chunks.push(part.value);}}finally{reader.releaseLock();}
    const text=Buffer.concat(chunks).toString('utf8');
    const data=await manageOwnerAccount(owner,request.headers,JSON.parse(text));
    if('cookies'in data)for(const cookie of data.cookies||[])responseHeaders.append('Set-Cookie',cookie);
    return reply({status:data.status},200);
  }catch(error){
    if(error instanceof AccountSecurityError)return reply({error:error.code},error.code==='TRY_LATER'?429:error.code==='EMAIL_UNAVAILABLE'?503:error.code==='RECENT_LOGIN_REQUIRED'?401:error.code==='EMAIL_IN_USE'?409:400);
    if(error instanceof SyntaxError)return reply({error:'INVALID_INPUT'},400);
    // Never return or log Better Auth/provider/Prisma messages or credentials.
    return reply({error:'REAUTH_REQUIRED'},401);
  }
}
