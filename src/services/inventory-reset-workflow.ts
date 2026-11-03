import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import type {PrismaClient} from '@/generated/prisma/client';
import {assertOwner,serializable} from './transaction';
import {resetSnapshot,snapshotDigest,readResetPlan,applyTestInventoryReset,type ResetPlan} from './inventory-reset';
import {inventoryResetEnabled,type AllResetReview} from '@/lib/all-inventory-reset';
import {signAllResetToken,verifyAllResetToken,type AllResetToken} from '@/lib/all-inventory-reset-token';
function enabled(){if(!inventoryResetEnabled())throw new Error('RESET_DISABLED');}
function identity(snapshot:Awaited<ReturnType<typeof resetSnapshot>>){if(snapshot.identity.database!==process.env.MONJI_RESET_TARGET||!['127.0.0.1','::1'].includes(snapshot.identity.server.split('/')[0]))throw new Error('RESET_DISABLED');if(snapshot.variants.some(v=>![25,50].includes(v.weightKg)))throw new Error('RESET_UNSUPPORTED_VARIANTS');}
function unblocked(snapshot:Awaited<ReturnType<typeof resetSnapshot>>){if(snapshot.activeOrders.length||snapshot.variants.some(v=>v.reservedBags!==0))throw new Error('RESET_ACTIVE_ORDERS');}
function review(snapshot:Awaited<ReturnType<typeof resetSnapshot>>,payload:AllResetToken,plan?:ResetPlan):AllResetReview{return {token:signAllResetToken(payload),environment:process.env.MONJI_TEST_DATABASE==='1'?'test':'development',database:snapshot.identity.database,server:snapshot.identity.server,port:snapshot.identity.port,variants:snapshot.variants.length,physicalBags:snapshot.variants.reduce((sum,v)=>sum+v.stockBags+v.reservedBags,0),activeOrders:snapshot.activeOrders,reservedVariants:snapshot.variants.filter(v=>v.reservedBags!==0).map(v=>({id:v.id,...v.product,weightKg:v.weightKg,reservedBags:v.reservedBags})),...(plan?{backup:{sha256:plan.backupSha256,tables:plan.restoredTables,verifiedAt:plan.createdAt}}:{})};}
export async function reviewAllInventoryReset(db:PrismaClient,owner:string){enabled();return serializable(db,async tx=>{await assertOwner(tx,owner);const snapshot=await resetSnapshot(tx);identity(snapshot);return review(snapshot,{owner,operation:randomUUID(),stage:1,digest:snapshotDigest(snapshot),database:snapshot.identity.database,expires:Date.now()+10*60000});});}
export async function backUpAllInventoryReset(db:PrismaClient,owner:string,token:string){
  enabled();const payload=verifyAllResetToken(token,owner,1);
  await serializable(db,async tx=>{await assertOwner(tx,owner);const snapshot=await resetSnapshot(tx);identity(snapshot);unblocked(snapshot);if(snapshotDigest(snapshot)!==payload.digest)throw new Error('RESET_PLAN_CHANGED');});
  const planId=randomUUID();
  await new Promise<void>((ok,reject)=>{const child=spawn(process.execPath,[resolve('node_modules/tsx/dist/cli.mjs'),resolve('scripts/prepare-inventory-reset.ts'),'--plan-id',planId],{env:process.env,stdio:'ignore',windowsHide:true});child.once('error',()=>reject(new Error('RESET_BACKUP_FAILED')));child.once('exit',code=>code===0?ok():reject(new Error('RESET_BACKUP_FAILED')));});
  const plan=await readResetPlan(planId);if(plan.id!==planId||!plan.restoreVerified||plan.restoredTables<1||plan.digest!==payload.digest)throw new Error('RESET_PLAN_CHANGED');
  return serializable(db,async tx=>{await assertOwner(tx,owner);const snapshot=await resetSnapshot(tx);identity(snapshot);unblocked(snapshot);if(snapshotDigest(snapshot)!==plan.digest)throw new Error('RESET_PLAN_CHANGED');return review(snapshot,{...payload,stage:2,planId,backupSha256:plan.backupSha256,expires:Date.now()+10*60000},plan);});
}
export async function finishAllInventoryReset(db:PrismaClient,owner:string,token:string,confirmation:string){enabled();const payload=verifyAllResetToken(token,owner,2);if(confirmation!=='RESET ALL INVENTORY')throw new Error('RESET_CONFIRMATION_REQUIRED');const plan=await readResetPlan(payload.planId);if(plan.id!==payload.planId||plan.backupSha256!==payload.backupSha256||plan.digest!==payload.digest||plan.snapshot.identity.database!==payload.database)throw new Error('RESET_BACKUP_INVALID');return applyTestInventoryReset(db,owner,{confirmation:plan.confirmation,developmentConfirmed:true,operationId:payload.operation},plan);}
