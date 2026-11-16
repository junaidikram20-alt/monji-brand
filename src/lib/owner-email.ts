import 'server-only';
import type {BetterAuthPlugin,DBAdapter} from 'better-auth';
import {APIError,createAuthEndpoint,sensitiveSessionMiddleware} from 'better-auth/api';
import {deleteSessionCookie} from 'better-auth/cookies';
import {z} from 'zod';

export const ownerEmailFreshnessMs=5*60*1000;
export class OwnerEmailError extends Error {
  constructor(public code:'RECENT_LOGIN_REQUIRED'|'EMAIL_IN_USE'|'INVALID_INPUT'|'REAUTH_REQUIRED'){super(code);}
}
type StoredOwner={id:string;email:string;isOwner:boolean;twoFactorEnabled?:boolean};
type StoredSession={id:string;userId:string;createdAt:Date;expiresAt:Date;mfaVerifiedAt?:Date|null};

// The built-in changeEmail flow requires delivery for verified accounts. This
// private Better Auth extension deliberately leaves the replacement unverified.
// Use the configured transactional adapter; no credential/account rows change.
export async function changeOwnerEmail(adapter:DBAdapter,ownerId:string,sessionId:string,newEmail:string,now=new Date()){
  return adapter.transaction(async tx=>{
    const session=await tx.findOne<StoredSession>({model:'session',where:[{field:'id',value:sessionId},{field:'userId',value:ownerId}]});
    const owner=await tx.findOne<StoredOwner>({model:'user',where:[{field:'id',value:ownerId}]});
    if(!owner?.isOwner||!session||new Date(session.expiresAt)<=now)throw new OwnerEmailError('REAUTH_REQUIRED');
    const createdAt=new Date(session.createdAt).getTime(),age=now.getTime()-createdAt;
    if(!Number.isFinite(age)||age<0||age>=ownerEmailFreshnessMs)throw new OwnerEmailError('RECENT_LOGIN_REQUIRED');
    if(owner.twoFactorEnabled&&(!session.mfaVerifiedAt||new Date(session.mfaVerifiedAt).getTime()<createdAt||new Date(session.mfaVerifiedAt)>now))throw new OwnerEmailError('REAUTH_REQUIRED');
    if(owner.email.toLowerCase()===newEmail)throw new OwnerEmailError('INVALID_INPUT');
    // Consume this session once. A concurrent submission waits on the same row
    // and then matches zero rows, so it cannot perform a second email change.
    const consumed=await tx.deleteMany({model:'session',where:[{field:'id',value:sessionId},{field:'userId',value:ownerId}]});
    if(consumed!==1)throw new OwnerEmailError('REAUTH_REQUIRED');
    const duplicate=await tx.findOne<StoredOwner>({model:'user',where:[{field:'email',value:newEmail,mode:'insensitive'}]});
    if(duplicate)throw new OwnerEmailError('EMAIL_IN_USE');
    const updated=await tx.updateMany({model:'user',where:[{field:'id',value:ownerId},{field:'isOwner',value:true},{field:'email',value:owner.email}],update:{email:newEmail,emailVerified:false,updatedAt:now}});
    if(updated!==1)throw new OwnerEmailError('REAUTH_REQUIRED');
    await tx.deleteMany({model:'session',where:[{field:'userId',value:ownerId}]});
    await tx.deleteMany({model:'verification',where:[{field:'value',value:ownerId}]});
    await tx.deleteMany({model:'verification',where:[{field:'id',value:`owner-email-change:${ownerId}`}]});
    await tx.create({model:'auditLog',data:{adminId:ownerId,action:'OWNER_EMAIL_CHANGED_UNVERIFIED',entity:'User',entityId:ownerId,createdAt:now}});
  });
}

export function ownerEmailPlugin(){return {
  id:'owner-email',
  schema:{
    session:{fields:{mfaVerifiedAt:{type:'date',required:false,input:false}}},
    auditLog:{modelName:'AuditLog',fields:{adminId:{type:'string',required:true},action:{type:'string',required:true},entity:{type:'string',required:true},entityId:{type:'string',required:true},createdAt:{type:'date',required:true}}},
  },
  endpoints:{changeOwnerEmail:createAuthEndpoint('/owner/change-email',{
    method:'POST',requireHeaders:true,use:[sensitiveSessionMiddleware],
    body:z.object({newEmail:z.string().trim().toLowerCase().pipe(z.email().max(254))}).strict(),
  },async ctx=>{
    try{await changeOwnerEmail(ctx.context.adapter,ctx.context.session.user.id,ctx.context.session.session.id,ctx.body.newEmail);}
    catch(error){
      const code=error instanceof OwnerEmailError?error.code:(error as {code?:string})?.code==='P2002'?'EMAIL_IN_USE':'REAUTH_REQUIRED';
      throw new APIError(code==='EMAIL_IN_USE'?'CONFLICT':code==='INVALID_INPUT'?'BAD_REQUEST':'UNAUTHORIZED',{code,message:code});
    }
    deleteSessionCookie(ctx);
    return ctx.json({status:'emailChanged' as const});
  })},
} satisfies BetterAuthPlugin;}
