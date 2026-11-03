-- CreateTable
CREATE TABLE "ManualSale" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "saleDate" TIMESTAMP(3) NOT NULL,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "paymentMethod" TEXT NOT NULL,
    "total" DECIMAL(32,2) NOT NULL,
    "adminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualSaleItem" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameUr" TEXT NOT NULL,
    "weightKg" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(32,2) NOT NULL,
    "movementId" TEXT NOT NULL,

    CONSTRAINT "ManualSaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualSalePayment" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "amount" DECIMAL(32,2) NOT NULL,
    "method" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "reference" TEXT,
    "reason" TEXT,
    "reversesId" TEXT,
    "adminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualSalePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualSaleReversal" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "reversedAt" TIMESTAMP(3) NOT NULL,
    "adminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualSaleReversal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualSaleReturn" (
    "id" TEXT NOT NULL,
    "reversalId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "movementId" TEXT NOT NULL,

    CONSTRAINT "ManualSaleReturn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ManualSale_reference_key" ON "ManualSale"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSale_idempotencyKey_key" ON "ManualSale"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ManualSale_saleDate_idx" ON "ManualSale"("saleDate");

-- CreateIndex
CREATE INDEX "ManualSale_customerPhone_idx" ON "ManualSale"("customerPhone");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSaleItem_movementId_key" ON "ManualSaleItem"("movementId");

-- CreateIndex
CREATE INDEX "ManualSaleItem_saleId_idx" ON "ManualSaleItem"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSalePayment_idempotencyKey_key" ON "ManualSalePayment"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSalePayment_reversesId_key" ON "ManualSalePayment"("reversesId");

-- CreateIndex
CREATE INDEX "ManualSalePayment_saleId_idx" ON "ManualSalePayment"("saleId");

-- CreateIndex
CREATE INDEX "ManualSalePayment_paidAt_idx" ON "ManualSalePayment"("paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSaleReversal_saleId_key" ON "ManualSaleReversal"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSaleReversal_idempotencyKey_key" ON "ManualSaleReversal"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ManualSaleReversal_reversedAt_idx" ON "ManualSaleReversal"("reversedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSaleReturn_itemId_key" ON "ManualSaleReturn"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "ManualSaleReturn_movementId_key" ON "ManualSaleReturn"("movementId");

-- AddForeignKey
ALTER TABLE "ManualSale" ADD CONSTRAINT "ManualSale_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleItem" ADD CONSTRAINT "ManualSaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "ManualSale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleItem" ADD CONSTRAINT "ManualSaleItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleItem" ADD CONSTRAINT "ManualSaleItem_movementId_fkey" FOREIGN KEY ("movementId") REFERENCES "StockMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSalePayment" ADD CONSTRAINT "ManualSalePayment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "ManualSale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSalePayment" ADD CONSTRAINT "ManualSalePayment_reversesId_fkey" FOREIGN KEY ("reversesId") REFERENCES "ManualSalePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSalePayment" ADD CONSTRAINT "ManualSalePayment_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleReversal" ADD CONSTRAINT "ManualSaleReversal_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "ManualSale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleReversal" ADD CONSTRAINT "ManualSaleReversal_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleReturn" ADD CONSTRAINT "ManualSaleReturn_reversalId_fkey" FOREIGN KEY ("reversalId") REFERENCES "ManualSaleReversal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleReturn" ADD CONSTRAINT "ManualSaleReturn_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ManualSaleItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualSaleReturn" ADD CONSTRAINT "ManualSaleReturn_movementId_fkey" FOREIGN KEY ("movementId") REFERENCES "StockMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Financial documents are append-only; corrections require linked reversals.
ALTER TABLE "ManualSale" ADD CONSTRAINT manual_sale_total_positive CHECK (total > 0), ADD CONSTRAINT manual_sale_method CHECK ("paymentMethod" IN ('CASH','BANK_TRANSFER','JAZZCASH','EASYPAISA','OTHER'));
ALTER TABLE "ManualSaleItem" ADD CONSTRAINT manual_sale_item_amount CHECK (quantity BETWEEN 1 AND 1000000 AND "weightKg" IN (25,50) AND "unitPrice">0 AND total="unitPrice"*quantity);
ALTER TABLE "ManualSalePayment" ADD CONSTRAINT manual_payment_sign CHECK (("reversesId" IS NULL AND amount>0) OR ("reversesId" IS NOT NULL AND amount<0 AND length(trim(reason))>=5)), ADD CONSTRAINT manual_payment_method CHECK (method IN ('CASH','BANK_TRANSFER','JAZZCASH','EASYPAISA','OTHER'));
ALTER TABLE "ManualSaleReversal" ADD CONSTRAINT manual_sale_reversal_reason CHECK (length(trim(reason))>=5);
CREATE TRIGGER manual_sale_immutable BEFORE UPDATE OR DELETE ON "ManualSale" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER manual_sale_item_immutable BEFORE UPDATE OR DELETE ON "ManualSaleItem" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER manual_payment_immutable BEFORE UPDATE OR DELETE ON "ManualSalePayment" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER manual_reversal_immutable BEFORE UPDATE OR DELETE ON "ManualSaleReversal" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER manual_return_immutable BEFORE UPDATE OR DELETE ON "ManualSaleReturn" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
