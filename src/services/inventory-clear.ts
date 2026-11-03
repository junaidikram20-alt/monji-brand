import {randomUUID} from 'node:crypto';
import type {Prisma,PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner} from './transaction';
import {syncStockAlert} from './inventory';
import {signClearToken,verifyClearToken,type ClearSnapshot,type ClearToken} from '@/lib/inventory-clear-token';
import type {InventoryClearReview} from '@/lib/inventory-clear';
import {inventoryToday} from '@/lib/inventory';
import {z} from 'zod';
import type {InventoryBlockers} from '@/lib/inventory-clear';
import {inventoryMutationLimits} from './inventory-limits';
export class InventoryBlockedError extends Error{constructor(public blockers:InventoryBlockers){super('CLEAR_RESERVED_STOCK');}}
export function inventoryFailure(error:unknown){
  if(error instanceof InventoryBlockedError)return {ok:false as const,error:error.message,blockers:error.blockers};
  const e=error as {code?:string;meta?:{code?:string;driverAdapterError?:{cause?:{originalCode?:string;code?:string}}}};
  const code=e?.meta?.code||e?.meta?.driverAdapterError?.cause?.originalCode||e?.meta?.driverAdapterError?.cause?.code||e?.code;
  if(['55P03','57014','P2028','P2024'].includes(code||''))return {ok:false as const,error:'INVENTORY_BUSY'};
  return {ok:false as const,error:error instanceof z.ZodError?'INVALID_INPUT':error instanceof Error&&['UNAUTHORIZED','CLEAR_CONFIRMATION_REQUIRED','CLEAR_REVIEW_EXPIRED','CLEAR_STOCK_CHANGED','CLEAR_ALREADY_EMPTY','INVENTORY_VARIANT_MISSING','EDIT_RESET_REQUIRED','INVALID_INPUT'].includes(error.message)?error.message:'ACTION_FAILED'};
}
async function snapshot(tx:Prisma.TransactionClient,variantId:string):Promise<ClearSnapshot>{
  const v=await tx.productVariant.findUnique({where:{id:variantId},include:{product:{select:{nameEn:true,nameUr:true}}}});
  if(!v||![25,50].includes(v.weightKg))throw new Error('INVENTORY_VARIANT_MISSING');
  const movements=await tx.stockMovement.count({where:{variantId}});
  return {variantId:v.id,nameEn:v.product.nameEn,nameUr:v.product.nameUr,weightKg:v.weightKg as 25|50,quantity:v.stockBags,reserved:v.reservedBags,updatedAt:v.updatedAt.toISOString(),movements};
}
async function assertUnreserved(tx:Prisma.TransactionClient,s:ClearSnapshot){
  const orders=await tx.order.findMany({where:{items:{some:{variantId:s.variantId}},OR:[{status:{in:['PENDING','CONFIRMED','PACKED']}},{restockedAt:null,dispatchedAt:null,stockDeductedAt:{not:null}}]},select:{id:true,reference:true,status:true},orderBy:{createdAt:'asc'}});
  if(s.reserved!==0||orders.length)throw new InventoryBlockedError({reserved:s.reserved,orders});
}
function review(payload:ClearToken):InventoryClearReview{return {...payload.snapshot,token:signClearToken(payload)};}
// stockBags is available stock; physical stock is stockBags + reservedBags.
// Clearing the former is safe only when every reservation is accounted for.
async function clearCommitments(tx:Prisma.TransactionClient,s:ClearSnapshot){
  const orders=await tx.order.findMany({where:{items:{some:{variantId:s.variantId}},OR:[{status:{in:['PENDING','CONFIRMED','PACKED']}},{restockedAt:null,dispatchedAt:null,stockDeductedAt:{not:null}}]},select:{id:true,reference:true,status:true,stockDeductedAt:true,restockedAt:true,dispatchedAt:true,items:{where:{variantId:s.variantId},select:{bagQuantity:true}}},orderBy:{createdAt:'asc'}});
  const refs=orders.map(({id,reference,status})=>({id,reference,status}));
  const valid=orders.every(o=>['PENDING','CONFIRMED','PACKED'].includes(o.status)&&o.stockDeductedAt&&!o.restockedAt&&!o.dispatchedAt);
  const allocated=orders.reduce((total,o)=>total+o.items.reduce((sum,i)=>sum+i.bagQuantity,0),0);
  if(!valid||allocated!==s.reserved)throw new InventoryBlockedError({reserved:s.reserved,orders:refs});
  return refs;
}
async function recheck(tx:Prisma.TransactionClient,payload:ClearToken){
  const current=await snapshot(tx,payload.snapshot.variantId);if(payload.availableOnly)await clearCommitments(tx,current);else await assertUnreserved(tx,current);
  if(JSON.stringify(current)!==JSON.stringify(payload.snapshot))throw new Error('CLEAR_STOCK_CHANGED');
  return current;
}
export async function prepareInventoryClear(db:PrismaClient,owner:string,variantId:string,allowEmpty=false){
  if(typeof variantId!=='string'||!variantId||variantId.length>128)throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);const current=await snapshot(tx,variantId);let orders:InventoryBlockers['orders']=[];if(allowEmpty)await assertUnreserved(tx,current);else orders=await clearCommitments(tx,current);return {...review({owner,stage:1,operation:randomUUID(),expires:Date.now()+5*60000,snapshot:current,availableOnly:!allowEmpty}),orders};});
}
export async function continueInventoryClear(db:PrismaClient,owner:string,token:string){
  const payload=verifyClearToken(token,owner,1);
  return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);const current=await recheck(tx,payload);const orders=payload.availableOnly?await clearCommitments(tx,current):[];return {...review({...payload,stage:2}),orders};});
}
export async function clearInventoryVariant(db:PrismaClient,owner:string,token:string,confirmation:string){
  const payload=verifyClearToken(token,owner,2);if(confirmation!=='RESET')throw new Error('CLEAR_CONFIRMATION_REQUIRED');
  return serializable(db,async tx=>{
    await inventoryMutationLimits(tx);await assertOwner(tx,owner);
    await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id=${payload.snapshot.variantId} FOR UPDATE`;
    const idempotencyKey=`inventory-clear:${payload.operation}`,prior=await tx.stockMovement.findUnique({where:{idempotencyKey}});
    if(prior){if(prior.adminId!==owner||prior.variantId!==payload.snapshot.variantId)throw new Error('INVALID_INPUT');return {previousQuantity:payload.snapshot.quantity};}
    const current=await recheck(tx,payload);if(current.quantity===0)throw new Error('CLEAR_ALREADY_EMPTY');
    const now=new Date(),businessDate=inventoryToday(now);
    await tx.productVariant.update({where:{id:current.variantId},data:{stockBags:0}});
    const movement=await tx.stockMovement.create({data:{variantId:current.variantId,quantity:-current.quantity,physicalDelta:-current.quantity,movementType:'ADJUSTMENT',reason:'ADJUSTMENT',adminId:owner,idempotencyKey,occurredAt:new Date(`${businessDate}T00:00:00Z`),note:`Owner confirmed single-variant available inventory clear. Previous available: ${current.quantity} bags; new available: 0 bags; reserved preserved: ${current.reserved}; ${current.weightKg} kg.`}});
    await tx.auditLog.create({data:{adminId:owner,action:'INVENTORY_VARIANT_CLEARED',entity:'ProductVariant',entityId:current.variantId,metadata:{movementId:movement.id,previousQuantity:current.quantity,newQuantity:0,reservedPreserved:current.reserved,previousPhysical:current.quantity+current.reserved,newPhysical:current.reserved,weightKg:current.weightKg,businessDate,occurredAt:now.toISOString(),confirmations:2}}});
    await syncStockAlert(tx,current.variantId);
    return {previousQuantity:current.quantity};
  });
}
export async function correctInventoryVariant(db:PrismaClient,owner:string,raw:unknown){
  const data=z.object({token:z.string().max(12000),quantity:z.number().int().min(0).max(2000000000),reason:z.string().trim().min(5).max(500)}).parse(raw);
  if(data.quantity===0)throw new Error('EDIT_RESET_REQUIRED');
  const payload=verifyClearToken(data.token,owner,1);
  return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id=${payload.snapshot.variantId} FOR UPDATE`;
    const idempotencyKey=`inventory-edit:${payload.operation}`,prior=await tx.stockMovement.findUnique({where:{idempotencyKey}});
    if(prior){if(prior.adminId!==owner||prior.variantId!==payload.snapshot.variantId||prior.quantity!==data.quantity-payload.snapshot.quantity||prior.note!==data.reason)throw new Error('INVALID_INPUT');return {previousQuantity:payload.snapshot.quantity};}
    await assertUnreserved(tx,await snapshot(tx,payload.snapshot.variantId));
    const current=await recheck(tx,payload),delta=data.quantity-current.quantity;if(!delta)return {previousQuantity:current.quantity};
    await tx.productVariant.update({where:{id:current.variantId},data:{stockBags:data.quantity}});
    const businessDate=inventoryToday(),movement=await tx.stockMovement.create({data:{variantId:current.variantId,quantity:delta,physicalDelta:delta,movementType:'ADJUSTMENT',reason:'ADJUSTMENT',note:data.reason,adminId:owner,idempotencyKey,occurredAt:new Date(`${businessDate}T00:00:00Z`)}});
    await tx.auditLog.create({data:{adminId:owner,action:'INVENTORY_CORRECTED',entity:'ProductVariant',entityId:current.variantId,metadata:{movementId:movement.id,previousQuantity:current.quantity,newQuantity:data.quantity,businessDate}}});await syncStockAlert(tx,current.variantId);return {previousQuantity:current.quantity};
  });
}
