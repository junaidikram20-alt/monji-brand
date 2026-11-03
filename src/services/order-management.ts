import type {Prisma,PrismaClient,OrderStatus} from '@/generated/prisma/client';
import {assertTransition} from '@/lib/workflow';
import {serializable,lockOrder,assertOwner,audit} from './transaction';
import {notify} from './notifications';
import {syncStockAlert} from './inventory';
export async function releaseStock(tx:Prisma.TransactionClient,order:{id:string;stockDeductedAt:Date|null;restockedAt:Date|null;dispatchedAt?:Date|null}) {
  if(!order.stockDeductedAt||order.restockedAt||order.dispatchedAt)return;
  const guarded=await tx.order.updateMany({where:{id:order.id,restockedAt:null},data:{restockedAt:new Date()}});if(guarded.count!==1)return;
  const items=await tx.orderItem.findMany({where:{orderId:order.id},orderBy:{variantId:'asc'}});
  for(const item of items){if(!item.variantId)throw new Error('INVENTORY_REVIEW_REQUIRED');const changed=await tx.productVariant.updateMany({where:{id:item.variantId,reservedBags:{gte:item.bagQuantity}},data:{stockBags:{increment:item.bagQuantity},reservedBags:{decrement:item.bagQuantity}}});if(changed.count!==1)throw new Error('INVENTORY_REVIEW_REQUIRED');await tx.stockMovement.create({data:{variantId:item.variantId,quantity:item.bagQuantity,reason:'CANCELLATION',movementType:'RELEASE',physicalDelta:0,orderId:order.id}});await syncStockAlert(tx,item.variantId);}
}
export async function changeOrderStatus(db:PrismaClient,adminId:string,orderId:string,to:OrderStatus,reason:string,expectedFrom?:OrderStatus) {
  if(reason.trim().length<5||reason.length>1000)throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);await lockOrder(tx,orderId);
    const order=await tx.order.findUniqueOrThrow({where:{id:orderId}});if(order.status===to)return order;
    if(expectedFrom&&order.status!==expectedFrom)throw new Error('INVALID_TRANSITION');
    assertTransition(order.status,to);
    if(to==='CONFIRMED'){
      const verified=await tx.paymentEntry.aggregate({where:{orderId},_sum:{amount:true}});
      // COD is retained for historical records only; no bypass of the payment gate.
      if(order.paymentMethod!=='ARRANGED'&&(order.paymentMethod==='COD'||!verified._sum.amount||verified._sum.amount.lt(order.total)))throw new Error('PAYMENT_REQUIRED');
      if(!order.stockDeductedAt||order.restockedAt||!order.reservationExpiresAt||order.reservationExpiresAt.getTime()<=Date.now())throw new Error('RESERVATION_EXPIRED');
      const items=await tx.orderItem.findMany({where:{orderId},include:{variant:true}});
      if(!items.length||items.some(i=>!i.variant||i.variant.reservedBags<i.bagQuantity))throw new Error('INVENTORY_REVIEW_REQUIRED');
    }
    if(to==='CANCELLED')await releaseStock(tx,order);
    const dispatch=to==='SHIPPED'||(to==='DELIVERED'&&!order.dispatchedAt);
    if(to==='DELIVERED'&&order.status==='SHIPPED'&&!order.dispatchedAt)throw new Error('INVENTORY_REVIEW_REQUIRED');
    if(dispatch){
      if(order.dispatchedAt||order.restockedAt||!order.stockDeductedAt)throw new Error('INVENTORY_REVIEW_REQUIRED');
      const items=await tx.orderItem.findMany({where:{orderId},orderBy:{variantId:'asc'}});
      if(!items.length)throw new Error('INVENTORY_REVIEW_REQUIRED');
      for(const item of items){
        if(!item.variantId)throw new Error('INVENTORY_REVIEW_REQUIRED');
        const updated=await tx.productVariant.updateMany({where:{id:item.variantId,reservedBags:{gte:item.bagQuantity}},data:{reservedBags:{decrement:item.bagQuantity}}});
        if(updated.count!==1)throw new Error('INVENTORY_REVIEW_REQUIRED');
        await tx.stockMovement.create({data:{variantId:item.variantId,quantity:-item.bagQuantity,reason:'ORDER',movementType:'DISPATCH',physicalDelta:-item.bagQuantity,orderId,adminId,note:reason.trim()}});
      }
    }
    const updated=await tx.order.update({where:{id:orderId},data:{status:to,...(dispatch?{dispatchedAt:new Date()}:{}),...(to==='DELIVERED'?{deliveredAt:new Date()}:{}),...(to==='CONFIRMED'?{confirmedAt:new Date(),confirmedById:adminId}:{}),...(to==='CANCELLED'?{cancellationReason:reason.trim()}:{})}});
    await tx.orderStatusEvent.create({data:{orderId,fromStatus:order.status,toStatus:to,adminId,reason:reason.trim()}});
    await audit(tx,adminId,`ORDER_${to}`,'Order',orderId);await notify(tx,orderId,`ORDER_${to}`,`status:${orderId}:${to}`,true);return updated;
  });
}
export async function extendReservation(db:PrismaClient,adminId:string,orderId:string,hours:number,reason:string) {
  if(!Number.isInteger(hours)||hours<1||hours>168||reason.trim().length<5)throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{await assertOwner(tx,adminId);await lockOrder(tx,orderId);const order=await tx.order.findUniqueOrThrow({where:{id:orderId}});if(order.status!=='PENDING'||order.restockedAt||!order.stockDeductedAt)throw new Error('INVALID_TRANSITION');await tx.order.update({where:{id:orderId},data:{reservationExpiresAt:new Date(Date.now()+hours*3600000)}});await audit(tx,adminId,'RESERVATION_EXTENDED','Order',orderId);await tx.orderStatusEvent.create({data:{orderId,fromStatus:'PENDING',toStatus:'PENDING',adminId,reason:reason.trim()}});});
}
export async function expireReservations(db:PrismaClient) {
  const candidates=await db.order.findMany({where:{status:'PENDING',reservationExpiresAt:{lt:new Date()},paymentEntries:{none:{}},claims:{none:{status:{in:['SUBMITTED_UNVERIFIED','MISMATCH','INFORMATION_REQUESTED']}}}},take:100,select:{id:true}});
  let count=0;
  for(const candidate of candidates)await serializable(db,async tx=>{await lockOrder(tx,candidate.id);const order=await tx.order.findUniqueOrThrow({where:{id:candidate.id},include:{paymentEntries:true,claims:true}});if(order.status!=='PENDING'||!order.reservationExpiresAt||order.reservationExpiresAt.getTime()>=Date.now()||order.paymentEntries.length||order.claims.some(c=>['SUBMITTED_UNVERIFIED','MISMATCH','INFORMATION_REQUESTED'].includes(c.status)))return;await releaseStock(tx,order);await tx.order.update({where:{id:order.id},data:{status:'CANCELLED',cancellationReason:'RESERVATION_EXPIRED'}});await tx.orderStatusEvent.create({data:{orderId:order.id,fromStatus:'PENDING',toStatus:'CANCELLED',reason:'RESERVATION_EXPIRED'}});await notify(tx,order.id,'ORDER_EXPIRED',`expired:${order.id}`,true);count++;});
  return count;
}
