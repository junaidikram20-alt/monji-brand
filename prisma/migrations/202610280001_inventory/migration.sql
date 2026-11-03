BEGIN;
CREATE TYPE "InventoryMovementType" AS ENUM ('OPENING','RECEIPT','ADJUSTMENT','RESERVATION','RELEASE','DISPATCH');
ALTER TABLE "ProductVariant"
 ADD COLUMN "reservedBags" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "lowStockThreshold" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "stockAlertState" TEXT NOT NULL DEFAULT 'NONE',
 ADD COLUMN "stockAlertVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "dispatchedAt" TIMESTAMP(3);
ALTER TABLE "StockMovement"
 ADD COLUMN "movementType" "InventoryMovementType" NOT NULL DEFAULT 'ADJUSTMENT',
 ADD COLUMN "physicalDelta" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ADD COLUMN "supplier" TEXT,
 ADD COLUMN "reference" TEXT;
ALTER TABLE "Notification" ADD COLUMN "variantId" TEXT;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Lock during additive reconciliation; existing available balances are preserved.
LOCK TABLE "ProductVariant", "Order", "OrderItem", "StockMovement" IN SHARE ROW EXCLUSIVE MODE;
UPDATE "ProductVariant" v SET "reservedBags"=r.quantity FROM (
 SELECT i."variantId", SUM(i."bagQuantity")::INTEGER quantity FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId"
 WHERE o.status IN ('PENDING','CONFIRMED','PACKED') AND o."stockDeductedAt" IS NOT NULL AND o."restockedAt" IS NULL GROUP BY i."variantId"
) r WHERE v.id=r."variantId";
UPDATE "StockMovement" SET "occurredAt"="createdAt", "physicalDelta"=CASE WHEN reason IN ('INITIAL','ADJUSTMENT') THEN quantity ELSE 0 END,
 "movementType"=CASE WHEN reason='INITIAL' THEN 'OPENING'::"InventoryMovementType" WHEN reason='ORDER' THEN 'RESERVATION'::"InventoryMovementType" WHEN reason='CANCELLATION' THEN 'RELEASE'::"InventoryMovementType" ELSE 'ADJUSTMENT'::"InventoryMovementType" END;
UPDATE "Order" o SET "dispatchedAt"=COALESCE((SELECT MIN(e."createdAt") FROM "OrderStatusEvent" e WHERE e."orderId"=o.id AND e."toStatus"='SHIPPED'),o."updatedAt") WHERE status IN ('SHIPPED','DELIVERED');
DROP INDEX "StockMovement_orderId_variantId_reason_key";
INSERT INTO "StockMovement" (id,"variantId",quantity,reason,"movementType","physicalDelta","orderId","adminId",note,"occurredAt","createdAt")
 SELECT 'legacy-dispatch-'||i.id,i."variantId",-i."bagQuantity",'ORDER','DISPATCH',-i."bagQuantity",o.id,o."confirmedById",'Legacy dispatch reconstructed from saved order; effective time from dispatch history or last update',o."dispatchedAt",CURRENT_TIMESTAMP
 FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId" WHERE o."dispatchedAt" IS NOT NULL AND i."variantId" IS NOT NULL;
-- The former unique key conflated reservation and dispatch; retain reservation/release idempotency by type.
CREATE UNIQUE INDEX "StockMovement_orderId_variantId_movementType_key" ON "StockMovement"("orderId","variantId","movementType");
INSERT INTO "StockMovement" (id,"variantId",quantity,reason,"movementType","physicalDelta",note,"occurredAt","createdAt")
 SELECT 'inventory-opening-'||v.id,v.id,(v."stockBags"+v."reservedBags"-COALESCE(m.balance,0))::INTEGER,'ADJUSTMENT','OPENING',(v."stockBags"+v."reservedBags"-COALESCE(m.balance,0))::INTEGER,
 'Opening reconciliation from persisted balance; preserves prior ledger rows',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
 FROM "ProductVariant" v LEFT JOIN (SELECT "variantId",SUM("physicalDelta") balance FROM "StockMovement" GROUP BY "variantId") m ON m."variantId"=v.id
 WHERE v."stockBags"+v."reservedBags"<>COALESCE(m.balance,0);
ALTER TABLE "ProductVariant"
 ADD CONSTRAINT "inventory_nonnegative_reservations" CHECK ("reservedBags">=0),
 ADD CONSTRAINT "inventory_physical_range" CHECK ("stockBags"::BIGINT+"reservedBags"<=2000000000),
 ADD CONSTRAINT "inventory_threshold_range" CHECK ("lowStockThreshold" BETWEEN 0 AND 1000000),
 ADD CONSTRAINT "inventory_alert_state" CHECK ("stockAlertState" IN ('NONE','LOW_STOCK','OUT_OF_STOCK'));
ALTER TABLE "StockMovement" ADD CONSTRAINT "inventory_delta_consistency" CHECK (
 ("movementType" IN ('RESERVATION','RELEASE') AND "physicalDelta"=0) OR
 ("movementType" IN ('OPENING','ADJUSTMENT') AND "physicalDelta"=quantity) OR
 ("movementType"='RECEIPT' AND quantity>0 AND "physicalDelta"=quantity) OR
 ("movementType"='DISPATCH' AND quantity<0 AND "physicalDelta"=quantity));
CREATE INDEX "StockMovement_occurredAt_movementType_idx" ON "StockMovement"("occurredAt","movementType");
CREATE TRIGGER inventory_ledger_append_only BEFORE UPDATE OR DELETE ON "StockMovement" FOR EACH ROW EXECUTE FUNCTION monji_append_only();

-- Normalize editable packaging copy only; historical order snapshots are untouched.
CREATE FUNCTION monji_inventory_terms_en(TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
 SELECT regexp_replace($1,'polythene[[:space:]]+','','gi');
$$;
CREATE FUNCTION monji_inventory_terms_ur(TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
 SELECT replace(replace(replace(replace(replace(replace(replace(replace($1,'پولی تھین کی ',''),'پولی تھین ',''),'بوریوں','توڑوں'),'بوریاں','توڑے'),'بوری','توڑا'),'توڑا کا','توڑے کا'),'توڑا کی','توڑے کی'),'کلو کی توڑا','کلو کا توڑا');
$$;
UPDATE "WebsiteContent" SET "textEn"=monji_inventory_terms_en("textEn"),"textUr"=monji_inventory_terms_ur("textUr"),"updatedAt"=CURRENT_TIMESTAMP WHERE "textEn" ~* 'polythene' OR "textUr" ~ 'پولی تھین|بوری';
UPDATE "Product" SET "descriptionEn"=monji_inventory_terms_en("descriptionEn"),"descriptionUr"=monji_inventory_terms_ur("descriptionUr"),"updatedAt"=CURRENT_TIMESTAMP WHERE "descriptionEn" ~* 'polythene' OR "descriptionUr" ~ 'پولی تھین|بوری';
UPDATE "ProductImage" SET "altEn"=monji_inventory_terms_en("altEn"),"altUr"=monji_inventory_terms_ur("altUr") WHERE "altEn" ~* 'polythene' OR "altUr" ~ 'پولی تھین|بوری';
UPDATE "WebsiteAsset" SET "altEn"=monji_inventory_terms_en("altEn"),"altUr"=monji_inventory_terms_ur("altUr"),"updatedAt"=CURRENT_TIMESTAMP WHERE "altEn" ~* 'polythene' OR "altUr" ~ 'پولی تھین|بوری';
DROP FUNCTION monji_inventory_terms_en(TEXT);
DROP FUNCTION monji_inventory_terms_ur(TEXT);
COMMIT;
