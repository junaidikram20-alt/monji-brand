-- CreateEnum
CREATE TYPE "PaymentClaimStatus" AS ENUM ('SUBMITTED_UNVERIFIED', 'VERIFIED', 'REJECTED', 'MISMATCH', 'INFORMATION_REQUESTED');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('DISABLED', 'PENDING', 'PROCESSING', 'ACCEPTED', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.






-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "confirmedById" TEXT,
ADD COLUMN     "paymentAccountId" TEXT,
ADD COLUMN     "paymentInstructionsEn" TEXT,
ADD COLUMN     "paymentInstructionsUr" TEXT,
ADD COLUMN     "reservationExpiresAt" TIMESTAMP(3),
ADD COLUMN     "trackingTokenHash" TEXT;

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "idempotencyKey" TEXT;

-- AlterTable
ALTER TABLE "StoreSettings" ADD COLUMN     "ownerEmailAlerts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reservationHours" INTEGER NOT NULL DEFAULT 24;

-- CreateTable
CREATE TABLE "PaymentAccount" (
    "id" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "instructionsEn" TEXT NOT NULL,
    "instructionsUr" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentClaim" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "claimedAmount" DECIMAL(14,2) NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "transactionReference" TEXT NOT NULL,
    "normalizedReference" TEXT NOT NULL,
    "status" "PaymentClaimStatus" NOT NULL DEFAULT 'SUBMITTED_UNVERIFIED',
    "receiptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentEntry" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "normalizedReference" TEXT NOT NULL,
    "transactionReference" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "adminId" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentReview" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "status" "PaymentClaimStatus" NOT NULL,
    "actualAmount" DECIMAL(14,2),
    "transactionReference" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderStatusEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "adminId" TEXT,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "orderId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailStatus" "EmailStatus" NOT NULL DEFAULT 'DISABLED',
    "emailAttempts" INTEGER NOT NULL DEFAULT 0,
    "emailAvailableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailLeaseAt" TIMESTAMP(3),
    "providerMessageId" TEXT,
    "lastEmailError" TEXT,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoredUpload" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "orderId" TEXT,
    "publicUrl" TEXT,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredUpload_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAccount_method_key" ON "PaymentAccount"("method");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentClaim_idempotencyKey_key" ON "PaymentClaim"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentClaim_receiptId_key" ON "PaymentClaim"("receiptId");

-- CreateIndex
CREATE INDEX "PaymentClaim_status_createdAt_idx" ON "PaymentClaim"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentClaim_method_normalizedReference_idx" ON "PaymentClaim"("method", "normalizedReference");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEntry_claimId_key" ON "PaymentEntry"("claimId");

-- CreateIndex
CREATE INDEX "PaymentEntry_orderId_idx" ON "PaymentEntry"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEntry_method_normalizedReference_key" ON "PaymentEntry"("method", "normalizedReference");

-- CreateIndex
CREATE INDEX "PaymentReview_claimId_createdAt_idx" ON "PaymentReview"("claimId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderStatusEvent_orderId_createdAt_idx" ON "OrderStatusEvent"("orderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_idempotencyKey_key" ON "Notification"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Notification_audience_readAt_createdAt_idx" ON "Notification"("audience", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_emailStatus_emailAvailableAt_idx" ON "Notification"("emailStatus", "emailAvailableAt");

-- CreateIndex
CREATE UNIQUE INDEX "StoredUpload_key_key" ON "StoredUpload"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Order_trackingTokenHash_key" ON "Order"("trackingTokenHash");

-- CreateIndex
CREATE INDEX "Order_status_reservationExpiresAt_idx" ON "Order"("status", "reservationExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_idempotencyKey_key" ON "StockMovement"("idempotencyKey");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentAccountId_fkey" FOREIGN KEY ("paymentAccountId") REFERENCES "PaymentAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentClaim" ADD CONSTRAINT "PaymentClaim_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentClaim" ADD CONSTRAINT "PaymentClaim_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "StoredUpload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentEntry" ADD CONSTRAINT "PaymentEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentEntry" ADD CONSTRAINT "PaymentEntry_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "PaymentClaim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentEntry" ADD CONSTRAINT "PaymentEntry_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReview" ADD CONSTRAINT "PaymentReview_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "PaymentClaim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReview" ADD CONSTRAINT "PaymentReview_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredUpload" ADD CONSTRAINT "StoredUpload_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PaymentAccount" ADD CONSTRAINT "manual_payment_account_only" CHECK ("method" <> 'COD');
ALTER TABLE "PaymentClaim" ADD CONSTRAINT "claim_positive_amount" CHECK ("claimedAmount" > 0);
ALTER TABLE "PaymentEntry" ADD CONSTRAINT "verified_positive_amount" CHECK ("amount" > 0);
ALTER TABLE "StoreSettings" ADD CONSTRAINT "reservation_hours_range" CHECK ("reservationHours" BETWEEN 1 AND 168);
ALTER TABLE "StoredUpload" ADD CONSTRAINT "upload_scope" CHECK ("scope" IN ('PRODUCT','RECEIPT'));
ALTER TABLE "Notification" ADD CONSTRAINT "notification_audience" CHECK ("audience" IN ('OWNER','CUSTOMER'));

CREATE FUNCTION monji_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Ledger and historical snapshots are append-only' USING ERRCODE = '23514'; END;
$$;
CREATE TRIGGER payment_entry_append_only BEFORE UPDATE OR DELETE ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER payment_review_append_only BEFORE UPDATE OR DELETE ON "PaymentReview" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER order_history_append_only BEFORE UPDATE OR DELETE ON "OrderStatusEvent" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER order_item_snapshot_immutable BEFORE UPDATE OR DELETE ON "OrderItem" FOR EACH ROW EXECUTE FUNCTION monji_append_only();

CREATE FUNCTION monji_order_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."subtotal" <> OLD."subtotal" OR NEW."shippingCharge" <> OLD."shippingCharge" OR NEW."total" <> OLD."total" OR NEW."currency" <> OLD."currency" THEN
    RAISE EXCEPTION 'Historical order amounts are immutable' USING ERRCODE='23514';
  END IF;
  IF NEW."status" <> OLD."status" THEN
    IF NOT ((OLD."status"='PENDING' AND NEW."status" IN ('CONFIRMED','CANCELLED')) OR
      (OLD."status"='CONFIRMED' AND NEW."status" IN ('PACKED','CANCELLED')) OR
      (OLD."status"='PACKED' AND NEW."status" IN ('SHIPPED','CANCELLED')) OR
      (OLD."status"='SHIPPED' AND NEW."status"='DELIVERED')) THEN
      RAISE EXCEPTION 'Invalid order transition' USING ERRCODE='23514';
    END IF;
    IF NEW."status"='CONFIRMED' THEN
      IF NEW."confirmedAt" IS NULL OR NEW."confirmedById" IS NULL OR NOT EXISTS (SELECT 1 FROM "User" WHERE "id"=NEW."confirmedById" AND "isOwner") OR
        NEW."paymentMethod"='COD' OR (SELECT COALESCE(SUM("amount"),0) FROM "PaymentEntry" WHERE "orderId"=NEW."id") < NEW."total" OR
        NEW."stockDeductedAt" IS NULL OR NEW."restockedAt" IS NOT NULL OR NEW."reservationExpiresAt" IS NULL OR NEW."reservationExpiresAt" <= now() THEN
        RAISE EXCEPTION 'Payment, owner approval and valid stock reservation required' USING ERRCODE='23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER order_financial_and_state_guard BEFORE UPDATE ON "Order" FOR EACH ROW EXECUTE FUNCTION monji_order_guard();

CREATE FUNCTION monji_payment_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE "id"=NEW."adminId" AND "isOwner") OR
     NOT EXISTS (SELECT 1 FROM "PaymentClaim" WHERE "id"=NEW."claimId" AND "orderId"=NEW."orderId" AND "method"=NEW."method" AND "normalizedReference"=NEW."normalizedReference") THEN
    RAISE EXCEPTION 'Owner verification and matching claim/order are required' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_entry_owner_guard BEFORE INSERT ON "PaymentEntry" FOR EACH ROW EXECUTE FUNCTION monji_payment_entry_guard();
