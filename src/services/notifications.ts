import type {Prisma} from '@/generated/prisma/client';
export async function notify(tx:Prisma.TransactionClient,orderId:string,kind:string,key:string,customer=false) {
  const settings=await tx.storeSettings.findUnique({where:{id:'store'},select:{ownerEmailAlerts:true}});
  await tx.notification.upsert({where:{idempotencyKey:`owner:${key}`},update:{},create:{idempotencyKey:`owner:${key}`,audience:'OWNER',orderId,kind,emailStatus:settings?.ownerEmailAlerts?'PENDING':'DISABLED'}});
  if(customer)await tx.notification.upsert({where:{idempotencyKey:`customer:${key}`},update:{},create:{idempotencyKey:`customer:${key}`,audience:'CUSTOMER',orderId,kind}});
}
