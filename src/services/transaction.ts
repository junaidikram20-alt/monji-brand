import {Prisma,type PrismaClient} from '@/generated/prisma/client';
export function serializationConflict(error:unknown) {const e=error as {code?:string;meta?:{code?:string;driverAdapterError?:{cause?:{originalCode?:string}}}}|null;return e?.code==='P2034'||(e?.code==='P2010'&&['40001','40P01'].includes(e.meta?.code||e.meta?.driverAdapterError?.cause?.originalCode||''));}
export async function serializable<T>(db:PrismaClient, run:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T> {
  for(let attempt=0;attempt<4;attempt++) {
    try{return await db.$transaction(run,{isolationLevel:'Serializable',timeout:20000,maxWait:10000});}
    catch(error){if(serializationConflict(error)&&attempt<3)continue;throw error;}
  }
  throw new Error('TRY_AGAIN');
}
export async function lockOrder(tx:Prisma.TransactionClient,id:string) {await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id"=${id} FOR UPDATE`;}
export async function assertOwner(tx:Prisma.TransactionClient,adminId:string) {const owner=await tx.user.findUnique({where:{id:adminId},select:{isOwner:true}});if(!owner?.isOwner)throw new Error('UNAUTHORIZED');}
export async function audit(tx:Prisma.TransactionClient,adminId:string,action:string,entity:string,entityId:string) {await tx.auditLog.create({data:{adminId,action,entity,entityId}});}
