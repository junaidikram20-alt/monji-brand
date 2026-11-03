import {createHash} from 'node:crypto';
import {Prisma,type PrismaClient,type PaymentClaimStatus} from '@/generated/prisma/client';
import {claimSchema,normalizedReference,amountInput} from '@/lib/workflow';
import {toMinor,fromMinor} from '@/lib/money';
import {serializable,lockOrder,assertOwner,audit} from './transaction';
import {notify} from './notifications';
export async function submitPaymentClaim(db:PrismaClient,orderId:string,input:unknown) {
  const data=claimSchema.parse(input);const amount=toMinor(data.amount);if(amount<=0n)throw new Error('INVALID_INPUT');
  const paidAt=new Date(`${data.paidAt}T00:00:00Z`);if(Number.isNaN(paidAt.getTime())||paidAt.toISOString().slice(0,10)!==data.paidAt||paidAt.getTime()>Date.now()+86400000)throw new Error('INVALID_INPUT');
  const key=createHash('sha256').update(`${orderId}:${data.idempotencyKey}`).digest('hex');
  try{return await serializable(db,async tx=>{
    await lockOrder(tx,orderId);
    const prior=await tx.paymentClaim.findUnique({where:{idempotencyKey:key}});if(prior)return prior;
    const order=await tx.order.findUniqueOrThrow({where:{id:orderId}});
    if(order.status!=='PENDING'||order.paymentMethod==='COD'||!order.trackingTokenHash)throw new Error('INVALID_TRANSITION');
    if(order.reservationExpiresAt&&order.reservationExpiresAt.getTime()<Date.now())throw new Error('RESERVATION_EXPIRED');
    if(data.receiptId){const receipt=await tx.storedUpload.findFirst({where:{id:data.receiptId,orderId,scope:'RECEIPT',paymentClaim:null}});if(!receipt)throw new Error('INVALID_UPLOAD');}
    const count=await tx.paymentClaim.count({where:{orderId}});if(count>=20)throw new Error('RATE_LIMITED');
    const claim=await tx.paymentClaim.create({data:{orderId,idempotencyKey:key,method:order.paymentMethod,transactionReference:data.transactionReference,normalizedReference:normalizedReference(data.transactionReference),claimedAmount:new Prisma.Decimal(fromMinor(amount)),paidAt,receiptId:data.receiptId||null,status:'SUBMITTED_UNVERIFIED'}});
    await notify(tx,orderId,'PAYMENT_SUBMITTED',`claim:${claim.id}`,true);return claim;
  });}catch(error){if(error&&typeof error==='object'&&'code'in error&&error.code==='P2002'){const previous=await db.paymentClaim.findUnique({where:{idempotencyKey:key}});if(previous)return previous;}throw error;}
}
export async function reviewPayment(db:PrismaClient,adminId:string,input:{claimId:string;status:PaymentClaimStatus;amount?:string;notes:string;reference:string;independentlyChecked:boolean}) {
  if(!['VERIFIED','REJECTED','MISMATCH','INFORMATION_REQUESTED'].includes(input.status)||input.notes.trim().length<5||input.notes.length>1500)throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);
    const base=await tx.paymentClaim.findUniqueOrThrow({where:{id:input.claimId}});await lockOrder(tx,base.orderId);
    const claim=await tx.paymentClaim.findUniqueOrThrow({where:{id:input.claimId},include:{order:true,entry:true}});
    if(claim.status===input.status)return claim;
    if(claim.status==='VERIFIED')throw new Error('ALREADY_VERIFIED');
    if(claim.order.status!=='PENDING')throw new Error('INVALID_TRANSITION');
    let actual:Prisma.Decimal|undefined;
    if(input.status==='VERIFIED'){
      if(!input.independentlyChecked)throw new Error('INDEPENDENT_CHECK_REQUIRED');
      if(claim.order.reservationExpiresAt&&claim.order.reservationExpiresAt.getTime()<Date.now())throw new Error('RESERVATION_EXPIRED');
      const value=amountInput.parse(input.amount);if(toMinor(value)<=0n)throw new Error('INVALID_INPUT');
      const ref=normalizedReference(input.reference);if(ref!==claim.normalizedReference)throw new Error('REFERENCE_MISMATCH');
      if(await tx.paymentEntry.findUnique({where:{method_normalizedReference:{method:claim.method,normalizedReference:ref}}}))throw new Error('DUPLICATE_REFERENCE');
      actual=new Prisma.Decimal(fromMinor(toMinor(value)));
      await tx.paymentEntry.create({data:{orderId:claim.orderId,claimId:claim.id,method:claim.method,normalizedReference:ref,transactionReference:input.reference.trim(),amount:actual,adminId,notes:input.notes.trim()}});
    }
    await tx.paymentReview.create({data:{claimId:claim.id,adminId,status:input.status,actualAmount:actual,transactionReference:input.reference.trim()||claim.transactionReference,notes:input.notes.trim()}});
    const updated=await tx.paymentClaim.update({where:{id:claim.id},data:{status:input.status}});
    await audit(tx,adminId,`PAYMENT_${input.status}`,'PaymentClaim',claim.id);
    await notify(tx,claim.orderId,`PAYMENT_${input.status}`,`review:${claim.id}:${input.status}:${updated.updatedAt.toISOString()}`,true);
    if(actual){const total=await tx.paymentEntry.aggregate({where:{orderId:claim.orderId},_sum:{amount:true}});if(total._sum.amount&&total._sum.amount.gte(claim.order.total))await notify(tx,claim.orderId,'AWAITING_CONFIRMATION',`ready:${claim.orderId}`,true);}
    return updated;
  });
}
