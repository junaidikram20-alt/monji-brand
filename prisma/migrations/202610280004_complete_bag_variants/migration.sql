BEGIN;
ALTER TABLE "ProductVariant" ALTER COLUMN price DROP NOT NULL;
ALTER TABLE "ProductVariant" DROP CONSTRAINT "variant_purchase_limit";
ALTER TABLE "ProductImage" ADD COLUMN "archivedAt" TIMESTAMP(3);
-- Each bag gallery (and the shared gallery) has its own active primary image.
DROP INDEX "single_primary_image_per_product";
CREATE UNIQUE INDEX "single_primary_image_per_bag" ON "ProductImage" ("productId", COALESCE("packagingWeightKg",0)) WHERE "isPrimary" = true AND "archivedAt" IS NULL;
ALTER TABLE "OrderItem" ADD COLUMN "imageUrlSnapshot" TEXT, ADD COLUMN "imageIllustrativeSnapshot" BOOLEAN;
-- Empty bag configurations are not stock receipts or business prices.
INSERT INTO "ProductVariant" (id,"productId","weightKg",sku,price,"isActive","updatedAt")
 SELECT 'bag-'||p.id||'-'||w.weight,p.id,w.weight,'MB-'||p.id||'-'||w.weight,NULL,false,CURRENT_TIMESTAMP
 FROM "Product" p CROSS JOIN (VALUES(25),(50)) w(weight)
 ON CONFLICT ("productId","weightKg") DO NOTHING;
UPDATE "ProductImage" i SET "variantId"=v.id FROM "ProductVariant" v WHERE i."productId"=v."productId" AND i."packagingWeightKg"=v."weightKg" AND i."variantId" IS NULL;
-- Totals scale with actual integer stock, not a business cap on bags.
ALTER TABLE "Order" ALTER COLUMN subtotal TYPE DECIMAL(32,2), ALTER COLUMN "discountAmount" TYPE DECIMAL(32,2), ALTER COLUMN total TYPE DECIMAL(32,2);
ALTER TABLE "OrderItem" ALTER COLUMN "lineTotal" TYPE DECIMAL(32,2), ALTER COLUMN "discountAmount" TYPE DECIMAL(32,2);
ALTER TABLE "PaymentClaim" ALTER COLUMN "claimedAmount" TYPE DECIMAL(32,2);
ALTER TABLE "PaymentEntry" ALTER COLUMN amount TYPE DECIMAL(32,2);
ALTER TABLE "PaymentReview" ALTER COLUMN "actualAmount" TYPE DECIMAL(32,2);
COMMIT;
