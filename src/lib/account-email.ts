import 'server-only';
import {createHash} from 'node:crypto';
import {decodeJwt} from 'jose';
import {getDb} from './db';

export const emailChangeIntent=(ownerId:string)=>`owner-email-change:${ownerId}`;
export const emailTokenDigest=(token:string)=>createHash('sha256').update(token).digest('hex');
export function accountEmailConfigured(){return !!process.env.AUTH_EMAIL_API_KEY?.trim()&&!!process.env.AUTH_EMAIL_FROM?.trim();}

// Separate from order-notification credentials: enabling account mail must not
// enable the existing order outbox or change its recipients.
export async function sendAccountVerification({user,token}:{user:{id:string;email:string};token:string}){
  if(!accountEmailConfigured())throw Error('ACCOUNT_EMAIL_UNAVAILABLE');
  const payload=decodeJwt(token),db=getDb();
  const owner=await db.user.findUnique({where:{id:user.id},select:{isOwner:true,email:true}});
  if(!owner?.isOwner||payload.requestType!=='change-email-verification'||payload.email!==owner.email||payload.updateTo!==user.email||typeof payload.exp!=='number')throw Error('ACCOUNT_EMAIL_INVALID');
  const expiresAt=new Date(payload.exp*1000),id=emailChangeIntent(user.id),value=emailTokenDigest(token);
  await db.verification.upsert({where:{id},create:{id,identifier:id,value,expiresAt},update:{value,expiresAt}});
  const link=new URL('/admin/security/confirm-email',process.env.BETTER_AUTH_URL);
  // Fragments never reach access logs, server-rendered HTML, or referrer headers.
  link.hash=new URLSearchParams({token}).toString();
  const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${process.env.AUTH_EMAIL_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`owner-email-${value}`},body:JSON.stringify({from:process.env.AUTH_EMAIL_FROM,to:[user.email],subject:'Confirm your Monji Brand account email',text:`Confirm your new Monji Brand owner email by opening this link in the browser where you are signed in, then selecting Confirm Email.\n\n${link}\n\nThis link expires in 15 minutes. Your email has not changed yet. If you did not request this change, do not confirm it.`})});
  if(!response.ok)throw Error('ACCOUNT_EMAIL_UNAVAILABLE');
}
