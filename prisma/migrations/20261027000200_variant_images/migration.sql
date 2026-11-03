-- Additive only: existing product galleries remain unassigned and retain their order.
ALTER TABLE "ProductImage" ADD COLUMN "variantId" TEXT;
ALTER TABLE "ProductImage" ADD COLUMN "isIllustrative" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "ProductVariant_productId_id_key" ON "ProductVariant"("productId", "id");
CREATE INDEX "ProductImage_productId_variantId_sortOrder_idx" ON "ProductImage"("productId", "variantId", "sortOrder");
-- The composite key also prevents linking an image to a different product's variant.
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_variantId_fkey"
  FOREIGN KEY ("productId", "variantId") REFERENCES "ProductVariant"("productId", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
