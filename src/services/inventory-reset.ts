import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import type {Prisma,PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner} from './transaction';
import {syncStockAlert} from './inventory';
import {inventoryToday} from '@/lib/inventory';
import {inventoryMutationLimits} from './inventory-limits';
export async function resetSnapshot(tx:Prisma.TransactionClient){
  const [identity,variants,activeOrders,orders,manualSales,movements,payments]=await Promise.all([
    tx.$queryRaw<{database:string;server:string;port:number}[]>`SELECT current_database() AS database, inet_server_addr()::text AS server, inet_server_port() AS port`,
    tx.productVariant.findMany({select:{id:true,productId:true,weightKg:true,stockBags:true,reservedBags:true,product:{select:{nameEn:true,nameUr:true}}},orderBy:{id:'asc'}}),
    tx.order.findMany({where:{OR:[{status:{in:['PENDING','CONFIRMED','PACKED']}},{restockedAt:null,dispatchedAt:null,stockDeductedAt:{not:null}}]},select:{id:true,reference:true,status:true},orderBy:{id:'asc'}}),
    tx.order.count(),tx.manualSale.count(),tx.stockMovement.count(),tx.paymentEntry.count(),
  ]);
  return {identity:identity[0],variants,activeOrders,orders,manualSales,movements,payments};
}
export type ResetPlan={id:string;createdAt:string;backupFile:string;backupSha256:string;restoreVerified:boolean;restoredTables:number;snapshot:Awaited<ReturnType<typeof resetSnapshot>>;digest:string;confirmation:string};
export const snapshotDigest=(snapshot:ResetPlan['snapshot'])=>createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
export async function readResetPlan(id?:string){if(id&&!/^[0-9a-f-]{36}$/i.test(id))throw new Error('RESET_BACKUP_INVALID');return JSON.parse(await readFile(resolve('.local-test-db/inventory-backups',id?`reset-plan-${id}.json`:'reset-plan.json'),'utf8')) as ResetPlan;}
export async function applyTestInventoryReset(db:PrismaClient,owner:string,input:{confirmation:string;developmentConfirmed:boolean;operationId?:string},providedPlan?:ResetPlan){
  if(process.env.NODE_ENV==='production'||(process.env.NODE_ENV!=='development'&&process.env.MONJI_TEST_DATABASE!=='1'))throw new Error('RESET_DISABLED');
  if(process.env.MONJI_ENABLE_TEST_RESET!=='true')throw new Error('RESET_DISABLED');
  const plan=providedPlan||await readResetPlan(),root=resolve('.local-test-db/inventory-backups')+sep,backup=resolve(plan.backupFile);
  if(!backup.startsWith(root)||!plan.restoreVerified||!Number.isFinite(Date.parse(plan.createdAt))||Date.parse(plan.createdAt)>Date.now()+60000||Date.now()-Date.parse(plan.createdAt)>86400000||!input.developmentConfirmed||input.confirmation!==plan.confirmation||process.env.MONJI_RESET_TARGET!==plan.snapshot.identity.database)throw new Error('RESET_CONFIRMATION_REQUIRED');
  if(createHash('sha256').update(await readFile(backup)).digest('hex')!==plan.backupSha256)throw new Error('RESET_BACKUP_INVALID');
  const operationId=input.operationId||plan.id;
  if(!/^[0-9a-f-]{36}$/i.test(operationId))throw new Error('RESET_CONFIRMATION_REQUIRED');
  return serializable(db,async tx=>{
    await inventoryMutationLimits(tx);
    await assertOwner(tx,owner);
    const previous=await tx.auditLog.findFirst({where:{action:'TEST_INVENTORY_RESET',entityId:operationId}});if(previous)return {variants:plan.snapshot.variants.length};
    await tx.$queryRaw`SELECT id FROM "ProductVariant" ORDER BY id FOR UPDATE`;
    const current=await resetSnapshot(tx);
    if(!['127.0.0.1','::1'].includes(String(current.identity.server).split('/')[0])||current.identity.database!==plan.snapshot.identity.database)throw new Error('RESET_DISABLED');
    if(current.activeOrders.length||current.variants.some(v=>v.reservedBags!==0))throw new Error('RESET_ACTIVE_ORDERS');
    if(snapshotDigest(current)!==plan.digest)throw new Error('RESET_PLAN_CHANGED');
    const now=new Date(),businessDate=inventoryToday(now);
    for(const v of current.variants){await tx.productVariant.update({where:{id:v.id},data:{stockBags:0}});await tx.stockMovement.create({data:{variantId:v.id,quantity:-v.stockBags,physicalDelta:-v.stockBags,movementType:'ADJUSTMENT',reason:'ADJUSTMENT',adminId:owner,idempotencyKey:'test-reset:'+operationId+':'+v.id,occurredAt:new Date(`${businessDate}T00:00:00Z`),note:`OWNER CONFIRMED DEVELOPMENT/TEST ZERO RECONCILIATION ${operationId}; previous physical/available: ${v.stockBags}; new: 0; ${v.weightKg} kg.`}});await syncStockAlert(tx,v.id);}
    await tx.auditLog.create({data:{adminId:owner,action:'TEST_INVENTORY_RESET',entity:'InventoryReset',entityId:operationId,metadata:{backupSha256:plan.backupSha256,backupPlanId:plan.id,restoredTables:plan.restoredTables,variants:current.variants.length,digest:plan.digest,database:current.identity.database,businessDate,occurredAt:now.toISOString(),physicalBefore:current.variants.reduce((sum,v)=>sum+v.stockBags,0),physicalAfter:0}}});return {variants:current.variants.length};
  });
}
