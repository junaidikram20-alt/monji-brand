import type {PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner} from './transaction';
export async function inventoryHistory(db:PrismaClient,owner:string,productId:string|undefined,page=1){
  if(!Number.isSafeInteger(page)||page<1||page>100000||productId&&productId.length>128)throw new Error('INVALID_INPUT');
  return serializable(db,async tx=>{await assertOwner(tx,owner);
    const rows=await tx.$queryRaw<{id:string;nameEn:string;nameUr:string;weightKg:number;quantity:number;movementType:string;idempotencyKey:string|null;occurredAt:Date;remaining:bigint}[]>`
      WITH selected AS (
        SELECT m.* FROM "StockMovement" m JOIN "ProductVariant" v ON v.id=m."variantId"
        WHERE (${productId??null}::text IS NULL OR v."productId"=${productId??null})
          AND NOT EXISTS(SELECT 1 FROM "InventoryHistoryHidden" h WHERE h."movementId"=m.id)
        ORDER BY m."createdAt" DESC,m.id DESC LIMIT 31 OFFSET ${(page-1)*30}
      ) SELECT m.id,p."nameEn",p."nameUr",v."weightKg",m.quantity,m."movementType"::text AS "movementType",m."idempotencyKey",m."occurredAt",m."createdAt",
        v."stockBags"::bigint - COALESCE((SELECT SUM(CASE WHEN n."movementType"='DISPATCH' THEN 0 ELSE n.quantity END) FROM "StockMovement" n WHERE n."variantId"=m."variantId" AND (n."createdAt",n.id)>(m."createdAt",m.id)),0)::bigint AS remaining
      FROM selected m JOIN "ProductVariant" v ON v.id=m."variantId" JOIN "Product" p ON p.id=v."productId" ORDER BY m."createdAt" DESC,m.id DESC`;
    return {rows:rows.slice(0,30).map(row=>({...row,remaining:Number(row.remaining)})),hasMore:rows.length>30};
  });
}
