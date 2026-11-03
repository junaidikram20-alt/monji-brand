import {createHash} from 'node:crypto';
import {Prisma,type PrismaClient} from '@/generated/prisma/client';
import {manualSaleInput,manualPaymentInput,manualReversalInput,paisa,currency,saleStatus} from '@/lib/manual-sales';
import {inventoryToday} from '@/lib/inventory';
import {serializable,assertOwner,audit} from './transaction';
import {syncStockAlert} from './inventory';

// Keep aggregate ledger arithmetic exact beyond Decimal's default 20 digits,
// without changing the shared constructor used by website checkout.
const LedgerDecimal=Prisma.Decimal.clone({precision:64});
const hash=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const key=(owner:string,scope:string,id:string)=>hash([owner,scope,id]);
const date=(value:string)=>new Date(value+'T00:00:00Z');
const amounts=(payments:{amount:Prisma.Decimal}[])=>payments.reduce((s,p)=>s.add(p.amount),new LedgerDecimal(0));
async function lockedSale(tx:Prisma.TransactionClient,id:string){await tx.$queryRaw`SELECT id FROM "ManualSale" WHERE id=${id} FOR UPDATE`;return tx.manualSale.findUniqueOrThrow({where:{id},include:{payments:true,reversal:true,items:true}});}
function replay(prior:{requestHash:string},digest:string){if(prior.requestHash!==digest)throw new Error('INVALID_INPUT');}

export async function createManualSale(db:PrismaClient,owner:string,raw:unknown){
  const input=manualSaleInput.parse(raw),requestHash=hash(input),idempotencyKey=key(owner,'manual-sale',input.idempotencyKey);
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);
    const prior=await tx.manualSale.findUnique({where:{idempotencyKey},include:{items:true}});
    if(prior){replay(prior,requestHash);return prior;}
    const v=await tx.productVariant.findUnique({where:{productId_weightKg:{productId:input.productId,weightKg:input.weightKg}},include:{product:true}});
    if(!v)throw new Error('INVENTORY_VARIANT_MISSING');
    await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id=${v.id} FOR UPDATE`;
    const changed=await tx.productVariant.updateMany({where:{id:v.id,stockBags:{gte:input.quantity}},data:{stockBags:{decrement:input.quantity}}});
    if(changed.count!==1)throw new Error('STOCK_CHANGED');
    const total=currency(paisa(input.unitPrice)*BigInt(input.quantity));
    const movement=await tx.stockMovement.create({data:{variantId:v.id,quantity:-input.quantity,physicalDelta:-input.quantity,movementType:'ADJUSTMENT',reason:'ADJUSTMENT',adminId:owner,occurredAt:date(input.date),reference:input.reference,note:['Manual sale: '+input.reference,input.notes].filter(Boolean).join('\n'),idempotencyKey:key(owner,'sale-stock',input.idempotencyKey)}});
    const sale=await tx.manualSale.create({data:{reference:input.reference,idempotencyKey,requestHash,saleDate:date(input.date),customerName:input.customerName||null,customerPhone:input.customerPhone?input.customerPhone.replace(/[^+\d]/g,''):null,paymentMethod:input.method,total,adminId:owner,items:{create:{variantId:v.id,nameEn:v.product.nameEn,nameUr:v.product.nameUr,weightKg:v.weightKg,quantity:input.quantity,unitPrice:input.unitPrice,total,movementId:movement.id}}},include:{items:true}});
    if(paisa(input.received)>0n)await tx.manualSalePayment.create({data:{saleId:sale.id,idempotencyKey:key(owner,'sale-initial-payment',input.idempotencyKey),requestHash,amount:input.received,method:input.method,paidAt:date(input.date),adminId:owner,reference:input.reference}});
    await syncStockAlert(tx,v.id);await audit(tx,owner,'MANUAL_SALE_CREATED','ManualSale',sale.id);
    return sale;
  });
}
export async function receiveManualPayment(db:PrismaClient,owner:string,raw:unknown){
  const input=manualPaymentInput.parse(raw),requestHash=hash(input),idempotencyKey=key(owner,'manual-payment',input.idempotencyKey);
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);const sale=await lockedSale(tx,input.saleId);
    const prior=await tx.manualSalePayment.findUnique({where:{idempotencyKey}});if(prior){replay(prior,requestHash);return prior;}
    if(sale.reversal||date(input.date)<sale.saleDate)throw new Error('INVALID_TRANSITION');
    if(amounts(sale.payments).add(input.amount).gt(sale.total))throw new Error('SALE_OVERPAYMENT');
    const payment=await tx.manualSalePayment.create({data:{saleId:sale.id,idempotencyKey,requestHash,amount:input.amount,method:input.method,paidAt:date(input.date),reference:input.reference||null,adminId:owner}});
    await audit(tx,owner,'MANUAL_PAYMENT_RECEIVED','ManualSalePayment',payment.id);return payment;
  });
}
export async function reverseManualPayment(db:PrismaClient,owner:string,raw:unknown){
  const input=manualReversalInput.extend({paymentId:manualReversalInput.shape.paymentId.unwrap()}).parse(raw),requestHash=hash(input),idempotencyKey=key(owner,'manual-refund',input.idempotencyKey);
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);const sale=await lockedSale(tx,input.saleId);
    const prior=await tx.manualSalePayment.findUnique({where:{idempotencyKey}});if(prior){replay(prior,requestHash);return prior;}
    const original=sale.payments.find(p=>p.id===input.paymentId);
    if(sale.reversal||!original||original.amount.lte(0)||sale.payments.some(p=>p.reversesId===original.id)||date(input.date)<original.paidAt)throw new Error('INVALID_TRANSITION');
    const payment=await tx.manualSalePayment.create({data:{saleId:sale.id,idempotencyKey,requestHash,amount:original.amount.negated(),method:original.method,paidAt:date(input.date),reversesId:original.id,reference:original.reference,reason:input.reason,adminId:owner}});
    await audit(tx,owner,'MANUAL_PAYMENT_REVERSED','ManualSalePayment',payment.id);return payment;
  });
}
export async function reverseManualSale(db:PrismaClient,owner:string,raw:unknown){
  const input=manualReversalInput.parse(raw),requestHash=hash(input),idempotencyKey=key(owner,'manual-sale-reversal',input.idempotencyKey);
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);const sale=await lockedSale(tx,input.saleId);
    const prior=await tx.manualSaleReversal.findUnique({where:{idempotencyKey}});if(prior){replay(prior,requestHash);return prior;}
    if(sale.reversal||date(input.date)<sale.saleDate)throw new Error('INVALID_TRANSITION');
    if(!amounts(sale.payments).isZero())throw new Error('SALE_REFUND_FIRST');
    const reversal=await tx.manualSaleReversal.create({data:{saleId:sale.id,idempotencyKey,requestHash,reason:input.reason,reversedAt:date(input.date),adminId:owner}});
    for(const item of [...sale.items].sort((a,b)=>a.variantId.localeCompare(b.variantId))){
      await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id=${item.variantId} FOR UPDATE`;
      await tx.productVariant.update({where:{id:item.variantId},data:{stockBags:{increment:item.quantity}}});
      const movement=await tx.stockMovement.create({data:{variantId:item.variantId,quantity:item.quantity,physicalDelta:item.quantity,movementType:'ADJUSTMENT',reason:'ADJUSTMENT',adminId:owner,occurredAt:date(input.date),reference:sale.reference,note:'Manual sale reversal: '+input.reason}});
      await tx.manualSaleReturn.create({data:{reversalId:reversal.id,itemId:item.id,movementId:movement.id}});await syncStockAlert(tx,item.variantId);
    }
    await audit(tx,owner,'MANUAL_SALE_REVERSED','ManualSale',sale.id);return reversal;
  });
}
export async function manualSalesReport(db:PrismaClient,owner:string,from=inventoryToday().slice(0,7)+'-01',to=inventoryToday()){
  // Inclusive business dates stored at UTC midnight; never a UTC timestamp day cut-off.
  const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(date(v).getTime())&&date(v).toISOString().slice(0,10)===v;
  if(!valid(from)||!valid(to)||from>to||to>inventoryToday())throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);
    const period={gte:date(from),lt:new Date(date(to).getTime()+86400000)};
    const [sold,reversed,received,sales]=await Promise.all([
      tx.manualSale.aggregate({where:{saleDate:period},_sum:{total:true}}),
      tx.manualSaleReversal.findMany({where:{reversedAt:period},select:{sale:{select:{total:true}}}}),
      tx.manualSalePayment.aggregate({where:{paidAt:period},_sum:{amount:true}}),
      tx.manualSale.findMany({include:{payments:true,reversal:true},orderBy:[{saleDate:'desc'},{id:'desc'}]}),
    ]);
    const zero=new LedgerDecimal(0),gross=new LedgerDecimal(sold._sum.total||0),returns=reversed.reduce((s,r)=>s.add(r.sale.total),zero);
    const rows=sales.map(s=>{const paid=amounts(s.payments),balance=s.reversal?zero:s.total.sub(paid);return {...s,paid,balance,status:s.reversal?'REVERSED':saleStatus(s.total.toFixed(2),paid.toFixed(2))};});
    const customers=new Map<string,{name:string|null;phone:string|null;balance:Prisma.Decimal}>();
    for(const s of rows.filter(s=>s.balance.gt(0))){const id=s.customerPhone?.replace(/^\+92/,'0')||s.id;const customer=customers.get(id)||{name:s.customerName,phone:s.customerPhone,balance:zero};customer.balance=customer.balance.add(s.balance);customers.set(id,customer);}
    return {from,to,gross,returns,net:gross.sub(returns),received:received._sum.amount||zero,outstanding:rows.reduce((s,r)=>s.add(r.balance),zero),customers:[...customers.values()],sales:rows};
  });
}
export async function manualSaleDetail(db:PrismaClient,owner:string,id:string){return serializable(db,async tx=>{await assertOwner(tx,owner);const sale=await tx.manualSale.findUniqueOrThrow({where:{id},include:{items:true,payments:{include:{admin:{select:{name:true}}},orderBy:[{paidAt:'asc'},{createdAt:'asc'}]},reversal:true}});const paid=amounts(sale.payments);return {...sale,paid,balance:sale.reversal?new Prisma.Decimal(0):sale.total.sub(paid),status:sale.reversal?'REVERSED':saleStatus(sale.total.toFixed(2),paid.toFixed(2))};});}
