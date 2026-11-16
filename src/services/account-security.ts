import 'server-only';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {getAuth} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {emailChangeIntent} from '@/lib/account-email';
import {serializable} from './transaction';

const currentPassword=z.string().min(1).max(128);
export const accountRequest=z.discriminatedUnion('action',[
  z.object({action:z.literal('password'),currentPassword,newPassword:z.string().min(16).max(128).refine(v=>! /^(.)\1+$/su.test(v)),confirmation:z.string().min(1).max(128)}).strict(),
  z.object({action:z.literal('email'),newEmail:z.string().trim().toLowerCase().pipe(z.email().max(254))}).strict(),
  z.object({action:z.literal('revokeSessions'),currentPassword}).strict(),
]);
export class AccountSecurityError extends Error{constructor(public code:'INVALID_INPUT'|'PASSWORD_MISMATCH'|'EMAIL_UNAVAILABLE'|'INVALID_LINK'|'TRY_LATER'|'REAUTH_REQUIRED'|'RECENT_LOGIN_REQUIRED'|'EMAIL_IN_USE'){super(code);}}
export async function accountAttempt(ownerId:string){
  const db=getDb(),key=`owner-account:${ownerId}`,now=Date.now();
  await serializable(db,async tx=>{
    const row=await tx.rateLimit.upsert({where:{key},create:{id:randomUUID(),key,count:0,lastRequest:BigInt(now)},update:{}});
    if(now-Number(row.lastRequest)<600000&&row.count>=5)throw new AccountSecurityError('TRY_LATER');
    await tx.rateLimit.update({where:{key},data:now-Number(row.lastRequest)>=600000?{count:1,lastRequest:BigInt(now)}:{count:{increment:1}}});
  });
}
function cookiesFrom(response:Response,headers:Headers){const updated=new Headers(headers);const cookies=response.headers.getSetCookie();if(cookies.length)updated.set('cookie',cookies.map(c=>c.split(';')[0]).join('; '));return updated;}
async function signOutEverywhere(auth:ReturnType<typeof getAuth>,headers:Headers){
  await auth.api.revokeSessions({headers});
  return auth.api.signOut({headers,asResponse:true});
}
export async function manageOwnerAccount(owner:{id:string},headers:Headers,raw:unknown){
  const parsed=accountRequest.safeParse(raw);if(!parsed.success)throw new AccountSecurityError('INVALID_INPUT');
  const input=parsed.data,db=getDb(),auth=getAuth();
  const identity=await db.user.findUnique({where:{id:owner.id},select:{id:true,isOwner:true,email:true}});
  const session=await auth.api.getSession({headers});
  if(!identity?.isOwner||session?.user.id!==owner.id)throw new AccountSecurityError('REAUTH_REQUIRED');
  if(input.action==='password'&&(input.newPassword===input.currentPassword||input.newPassword!==input.confirmation))throw new AccountSecurityError(input.newPassword!==input.confirmation?'PASSWORD_MISMATCH':'INVALID_INPUT');
  await accountAttempt(owner.id);
  if('currentPassword'in input)await auth.api.verifyPassword({headers,body:{password:input.currentPassword}});
  if(input.action==='email'){
    if(input.newEmail===identity.email.toLowerCase())throw new AccountSecurityError('INVALID_INPUT');
    const response=await auth.api.changeOwnerEmail({headers,body:{newEmail:input.newEmail},asResponse:true});
    if(!response.ok){const data=await response.json();throw new AccountSecurityError(['RECENT_LOGIN_REQUIRED','EMAIL_IN_USE','INVALID_INPUT'].includes(data.code)?data.code:'REAUTH_REQUIRED');}
    return {status:'emailChanged' as const,cookies:response.headers.getSetCookie()};
  }
  if(input.action==='password'){
    const response=await auth.api.changePassword({headers,body:{currentPassword:input.currentPassword,newPassword:input.newPassword,revokeOtherSessions:true},asResponse:true});
    if(!response.ok)throw new AccountSecurityError('REAUTH_REQUIRED');
    const signedOut=await signOutEverywhere(auth,cookiesFrom(response,headers));
    await db.verification.deleteMany({where:{OR:[{id:emailChangeIntent(owner.id)},{value:owner.id}]}});
    await db.auditLog.create({data:{adminId:owner.id,action:'OWNER_PASSWORD_CHANGED',entity:'User',entityId:owner.id}});
    return {status:'passwordChanged' as const,cookies:signedOut.headers.getSetCookie()};
  }
  await auth.api.revokeOtherSessions({headers});
  await db.auditLog.create({data:{adminId:owner.id,action:'OWNER_OTHER_SESSIONS_REVOKED',entity:'User',entityId:owner.id}});
  return {status:'sessionsRevoked' as const};
}
