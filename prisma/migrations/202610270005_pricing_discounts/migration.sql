BEGIN;
-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED');

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "purchaseLimit" INTEGER;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "discountIdSnapshot" TEXT,
ADD COLUMN     "discountNameEn" TEXT,
ADD COLUMN     "discountNameUr" TEXT,
ADD COLUMN     "discountType" "DiscountType",
ADD COLUMN     "discountValue" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "Discount" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "nameEn" TEXT NOT NULL,
    "nameUr" TEXT NOT NULL,
    "type" "DiscountType" NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Discount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Discount_productId_enabled_idx" ON "Discount"("productId", "enabled");

-- AddForeignKey
ALTER TABLE "Discount" ADD CONSTRAINT "Discount_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Discount" ADD CONSTRAINT "Discount_productId_variantId_fkey" FOREIGN KEY ("productId", "variantId") REFERENCES "ProductVariant"("productId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_purchase_limit" CHECK ("purchaseLimit" IS NULL OR "purchaseLimit" BETWEEN 1 AND 999);
ALTER TABLE "Discount" ADD CONSTRAINT "discount_valid_value" CHECK ("value" > 0 AND ("type" <> 'PERCENTAGE' OR "value" <= 100)),
  ADD CONSTRAINT "discount_valid_dates" CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "endsAt" > "startsAt");
-- Add zero-valued discount snapshots without rewriting historical financial amounts.
ALTER TABLE "OrderItem" DROP CONSTRAINT "item_valid_amounts";
ALTER TABLE "OrderItem" ADD CONSTRAINT "item_valid_amounts" CHECK (
  "unitPrice" >= 0 AND "discountAmount" >= 0 AND "discountAmount" <= "unitPrice" * "bagQuantity" AND
  "lineTotal" = "unitPrice" * "bagQuantity" - "discountAmount");
ALTER TABLE "Order" DROP CONSTRAINT "order_valid_amounts";
ALTER TABLE "Order" ADD CONSTRAINT "order_valid_amounts" CHECK (
  "subtotal" >= 0 AND "shippingCharge" >= 0 AND "discountAmount" >= 0 AND "discountAmount" <= "subtotal" AND
  "total" = "subtotal" - "discountAmount" + "shippingCharge");
CREATE FUNCTION monji_discount_snapshot_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."discountAmount" <> OLD."discountAmount" THEN
    RAISE EXCEPTION 'Historical order discounts are immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER order_discount_snapshot_immutable BEFORE UPDATE ON "Order" FOR EACH ROW EXECUTE FUNCTION monji_discount_snapshot_guard();
COMMIT;
