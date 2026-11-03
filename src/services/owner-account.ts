import {randomUUID} from 'node:crypto';
import {hashPassword,verifyPassword} from 'better-auth/crypto';
import {z} from 'zod';
import type {PrismaClient} from '@/generated/prisma/client';
import {serializable,audit} from './transaction';
import {parseOwnerInput} from '@/lib/owner-input';
const email=z.email().max(254).transform(value=>value.toLowerCase());
const password=z.string().min(16).max(128);
export async function provisionOwner(db:PrismaClient,raw:unknown) {
  const input=parseOwnerInput(raw);
  const hash=await hashPassword(input.password);
  return serializable(db,async tx=>{
    if(await tx.user.count({where:{isOwner:true}}))throw new Error('OWNER_EXISTS');
    if(await tx.user.findUnique({where:{email:input.email}}))throw new Error('EMAIL_IN_USE');
    const id=randomUUID();
    const owner=await tx.user.create({data:{id,name:input.name,email:input.email,emailVerified:true,isOwner:true,accounts:{create:{id:randomUUID(),providerId:'credential',accountId:id,password:hash}}},select:{id:true}});
    await audit(tx,id,'OWNER_PROVISIONED','User',id);
    return owner;
  });
}
export async function changeOwnerPassword(db:PrismaClient,raw:unknown) {
  const parsed=z.object({email,currentPassword:z.string().min(1).max(128),newPassword:password}).safeParse(raw);
  if(!parsed.success||parsed.data.currentPassword===parsed.data.newPassword)throw new Error('INVALID_OWNER_INPUT');
  const input=parsed.data,newHash=await hashPassword(input.newPassword);
  await serializable(db,async tx=>{
    const owner=await tx.user.findUnique({where:{email:input.email},select:{id:true,isOwner:true}});
    if(!owner?.isOwner)throw new Error('INVALID_CREDENTIALS');
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${owner.id} FOR UPDATE`;
    const account=await tx.account.findFirst({where:{userId:owner.id,providerId:'credential'}});
    if(!account?.password||!await verifyPassword({hash:account.password,password:input.currentPassword}))throw new Error('INVALID_CREDENTIALS');
    await tx.account.update({where:{id:account.id},data:{password:newHash}});
    await tx.session.deleteMany({where:{userId:owner.id}});
    // Revoke pending MFA/trusted-device verification records; do not disable MFA.
    await tx.verification.deleteMany({where:{value:owner.id}});
    await audit(tx,owner.id,'OWNER_PASSWORD_CHANGED','User',owner.id);
  });
}
