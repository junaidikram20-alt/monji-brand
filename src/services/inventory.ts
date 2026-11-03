import {createHash} from 'node:crypto';
import {z} from 'zod';
import type {Prisma,PrismaClient} from '@/generated/prisma/client';
import {inventoryInput,inventorySelectionInput,inventoryStatus,inventoryFilters,type InventoryChange} from '@/lib/inventory';
import {serializable,assertOwner,audit} from './transaction';
import {stockFinancialInput,stockFinancialValues} from '@/lib/stock-financials';
import {inventoryMutationLimits} from './inventory-limits';

export async function syncStockAlert(tx:Prisma.TransactionClient,variantId:string){
  const v=await tx.productVariant.findUniqueOrThrow({where:{id:variantId}});
  const state=inventoryStatus(v.stockBags,v.lowStockThreshold);
  if(state===v.stockAlertState)return;
  const updated=await tx.productVariant.update({where:{id:variantId},data:{stockAlertState:state,stockAlertVersion:{increment:1}}});
  if(state!=='NONE')await tx.notification.create({data:{audience:'OWNER',kind:state,variantId,idempotencyKey:`inventory:${variantId}:${updated.stockAlertVersion}`,emailStatus:'DISABLED'}});
}
export async function recordInventory(db:PrismaClient,adminId:string,raw:unknown){
  const data=inventoryInput.parse(raw);
  return serializable(db,async tx=>{
    await inventoryMutationLimits(tx);
    await assertOwner(tx,adminId);
    await applyInventory(tx,adminId,data);
  });
}
async function applyInventory(tx:Prisma.TransactionClient,adminId:string,data:ReturnType<typeof inventoryInput.parse>){
    const key=createHash('sha256').update(`${adminId}:inventory:${data.idempotencyKey}`).digest('hex');
    const prior=await tx.stockMovement.findUnique({where:{idempotencyKey:key}});
    if(prior){if(prior.variantId!==data.variantId||prior.movementType!==data.kind||Math.abs(prior.quantity)!==data.quantity)throw new Error('INVALID_INPUT');return {movement:prior,created:false};}
    await tx.$queryRaw`SELECT "id" FROM "ProductVariant" WHERE "id"=${data.variantId} FOR UPDATE`;
    const v=await tx.productVariant.findUniqueOrThrow({where:{id:data.variantId}});
    const delta=data.kind==='RECEIPT'?data.quantity:-data.quantity;
    if(v.stockBags+delta<0||v.stockBags+v.reservedBags+delta>2000000000)throw new Error('STOCK_CHANGED');
    await tx.productVariant.update({where:{id:v.id},data:{stockBags:{increment:delta}}});
    const movement=await tx.stockMovement.create({data:{variantId:v.id,quantity:delta,physicalDelta:delta,movementType:data.kind,reason:'ADJUSTMENT',adminId,idempotencyKey:key,note:[data.reason,data.notes].filter(Boolean).join('\n'),supplier:data.supplier||null,reference:data.reference||null,occurredAt:new Date(`${data.date}T00:00:00Z`)}});
    await syncStockAlert(tx,v.id);await audit(tx,adminId,`INVENTORY_${data.kind}`,'ProductVariant',v.id);
    return {movement,created:true};
}
export async function recordInventorySelection(db:PrismaClient,adminId:string,raw:unknown):Promise<InventoryChange>{
  const selection=inventorySelectionInput.parse(raw);
  const financial=stockFinancialInput.parse(raw),amounts=stockFinancialValues(selection.quantity,financial.unitPrice,financial.amountPaid);
  if(selection.kind==='RECEIPT'&&(financial.customerName||financial.customerPhone))throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{
    await inventoryMutationLimits(tx);
    await assertOwner(tx,adminId);
    const variant=await tx.productVariant.findUnique({where:{productId_weightKg:{productId:selection.productId,weightKg:selection.weightKg}},select:{id:true}});
    if(!variant)throw new Error('INVENTORY_VARIANT_MISSING');
    const {movement,created}=await applyInventory(tx,adminId,inventoryInput.parse({...selection,variantId:variant.id,reason:selection.kind==='RECEIPT'?'Stock receipt':selection.reason}));
    const details={...amounts,customerName:financial.customerName||null,customerPhone:financial.customerPhone||null};
    const prior=await tx.inventoryFinancialDetails.findUnique({where:{movementId:movement.id}});
    if(prior){const saved={unitPrice:prior.unitPrice?.toFixed(2)??null,total:prior.total?.toFixed(2)??null,amountPaid:prior.amountPaid?.toFixed(2)??null,balance:prior.balance?.toFixed(2)??null,customerName:prior.customerName,customerPhone:prior.customerPhone};if(JSON.stringify(saved)!==JSON.stringify(details))throw new Error('INVALID_INPUT');}
    else if(Object.values(details).some(value=>value!==null)){
      // Do not attach new amounts to a previously recorded stock-only operation.
      if(!created)throw new Error('INVALID_INPUT');
      await tx.inventoryFinancialDetails.create({data:{movementId:movement.id,...details}});
      await audit(tx,adminId,'INVENTORY_FINANCIALS_SAVED','StockMovement',movement.id);
    }
    const row=await tx.productVariant.findUniqueOrThrow({where:{id:variant.id},include:{product:{select:{nameEn:true,nameUr:true}}}});
    return {productId:row.productId,variantId:row.id,nameEn:row.product.nameEn,nameUr:row.product.nameUr,weightKg:row.weightKg,quantity:selection.quantity,kind:selection.kind,availableBags:row.stockBags};
  });
}
export async function setInventoryThreshold(db:PrismaClient,adminId:string,raw:unknown){
  const input=z.object({variantId:z.string().min(1),threshold:z.coerce.number().int().min(0).max(1000000)}).parse(raw);
  return serializable(db,async tx=>{await assertOwner(tx,adminId);await tx.productVariant.update({where:{id:input.variantId},data:{lowStockThreshold:input.threshold}});await syncStockAlert(tx,input.variantId);await audit(tx,adminId,'INVENTORY_THRESHOLD','ProductVariant',input.variantId);});
}
export function inventoryWhere(raw:unknown,db?:PrismaClient){
  const filters=inventoryFilters.parse(raw);
  const {productId,categoryId,weight,type,from,to,q,status}=filters;
  if(status&&!db)throw new Error('INVALID_INPUT');
  const stock:Prisma.ProductVariantWhereInput=status==='OUT_OF_STOCK'?{stockBags:0}:status==='LOW_STOCK'?{lowStockThreshold:{gt:0},stockBags:{gt:0,lt:db!.productVariant.fields.lowStockThreshold}}:status==='IN_STOCK'?{stockBags:{gt:0},OR:[{lowStockThreshold:0},{stockBags:{gte:db!.productVariant.fields.lowStockThreshold}}]}:{};
  const start=from?new Date(`${from}T00:00:00Z`):undefined,end=to?new Date(`${to}T00:00:00Z`):undefined;
  if((start&&(Number.isNaN(start.getTime())||start.toISOString().slice(0,10)!==from))||(end&&(Number.isNaN(end.getTime())||end.toISOString().slice(0,10)!==to))||(start&&end&&start>end))throw new Error('INVALID_INPUT');
  if(end)end.setUTCDate(end.getUTCDate()+1);
  const product:Prisma.ProductWhereInput={...(categoryId?{categoryId}:{}),...(q?{OR:[{nameEn:{contains:q,mode:'insensitive'}},{nameUr:{contains:q,mode:'insensitive'}},{slug:{contains:q,mode:'insensitive'}}]}:{})};
  const variant:Prisma.ProductVariantWhereInput={...stock,...(weight?{weightKg:Number(weight)}:{}),...(productId?{productId}:{}),...(Object.keys(product).length?{product:{is:product}}:{})};
  const movement:Prisma.StockMovementWhereInput={...(Object.keys(variant).length?{variant:{is:variant}}:{}),...(type?{movementType:type}:{}),...(start||end?{occurredAt:{...(start?{gte:start}:{}),...(end?{lt:end}:{})}}:{})};
  return {variant,movement,filters};
}
export async function inventoryReport(db:PrismaClient,adminId:string,raw:unknown){
  const where=inventoryWhere(raw,db);
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);
    const variants=await tx.productVariant.findMany({where:where.variant,include:{product:{include:{category:true}}},orderBy:[{product:{nameEn:'asc'}},{productId:'asc'},{weightKg:'asc'}]});
    const movements=await tx.stockMovement.findMany({where:where.movement,include:{variant:{include:{product:{include:{category:true}}}},order:{select:{reference:true}},admin:{select:{name:true}}},orderBy:[{occurredAt:'desc'},{id:'desc'}],take:101,...(where.filters.after?{cursor:{id:where.filters.after},skip:1}:{})});
    const dispatched=await tx.stockMovement.aggregate({where:{...where.movement,movementType:'DISPATCH'},_sum:{quantity:true}});
    return {variants,movements:movements.slice(0,100),hasMore:movements.length>100,dispatched:dispatched._sum.quantity?-dispatched._sum.quantity:0};
  });
}
