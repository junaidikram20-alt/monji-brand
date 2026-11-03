import {randomUUID} from 'node:crypto';
import type {Prisma,PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner} from './transaction';
import {inventoryMutationLimits} from './inventory-limits';
import {signHistoryReview,verifyHistoryReview,type HistoryReview} from '@/lib/history-reset-token';
async function snapshot(tx:Prisma.TransactionClient,scope:string|null){
  const [row]=await tx.$queryRaw<{count:bigint;digest:string}[]>`SELECT COUNT(*) AS count,md5(COALESCE(string_agg(m.id,',' ORDER BY m.id),'')) AS digest FROM "StockMovement" m JOIN "ProductVariant" v ON v.id=m."variantId" WHERE (${scope}::text IS NULL OR v."productId"=${scope}) AND NOT EXISTS(SELECT 1 FROM "InventoryHistoryHidden" h WHERE h."movementId"=m.id)`;
  if(Number(row.count)>100000)throw Error('HISTORY_LIMIT');return {count:Number(row.count),digest:row.digest};
}
function review(data:HistoryReview){return {token:signHistoryReview(data),count:data.count,scope:data.scope};}
async function check(tx:Prisma.TransactionClient,data:HistoryReview){const current=await snapshot(tx,data.scope);if(current.count!==data.count||current.digest!==data.digest)throw Error('HISTORY_CHANGED');}
export async function prepareHistoryReset(db:PrismaClient,owner:string,scope:string|null){
  if(scope!==null&&(typeof scope!=='string'||!scope||scope.length>128))throw Error('INVALID_INPUT');
  return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);const state=await snapshot(tx,scope);if(!state.count)throw Error('HISTORY_EMPTY');return review({...state,owner,scope,stage:1,operation:randomUUID(),expires:Date.now()+300000});});
}
export async function continueHistoryReset(db:PrismaClient,owner:string,token:string){const data=verifyHistoryReview(token,owner,1);return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);await check(tx,data);return review({...data,stage:2});});}
export async function resetHistoryView(db:PrismaClient,owner:string,token:string,confirmation:string){
  const data=verifyHistoryReview(token,owner,2);if(confirmation!=='RESET HISTORY')throw Error('HISTORY_CONFIRM');
  return serializable(db,async tx=>{await inventoryMutationLimits(tx);await assertOwner(tx,owner);await tx.$queryRaw`SELECT pg_advisory_xact_lock(731104222)::text`;
    const prior=await tx.inventoryHistoryReset.findUnique({where:{operation:data.operation}});if(prior){if(prior.ownerId!==owner||prior.scopeProductId!==data.scope)throw Error('HISTORY_CONFIRM');return {count:prior.affectedCount};}
    await check(tx,data);const reset=await tx.inventoryHistoryReset.create({data:{ownerId:owner,scopeProductId:data.scope,affectedCount:data.count,operation:data.operation}});
    const inserted=await tx.$executeRaw`INSERT INTO "InventoryHistoryHidden" ("movementId","resetId") SELECT m.id,${reset.id} FROM "StockMovement" m JOIN "ProductVariant" v ON v.id=m."variantId" WHERE (${data.scope}::text IS NULL OR v."productId"=${data.scope}) AND NOT EXISTS(SELECT 1 FROM "InventoryHistoryHidden" h WHERE h."movementId"=m.id)`;
    if(inserted!==data.count)throw Error('HISTORY_CHANGED');await tx.auditLog.create({data:{adminId:owner,action:'INVENTORY_HISTORY_VIEW_RESET',entity:'InventoryHistoryReset',entityId:reset.id,metadata:{affectedCount:data.count,scopeProductId:data.scope,confirmations:2}}});return {count:data.count};
  });
}
