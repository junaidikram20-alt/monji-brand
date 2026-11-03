ALTER TABLE "Order" ADD COLUMN "deliveryPending" BOOLEAN NOT NULL DEFAULT false;
-- Offline requests need owner acceptance, not an online receipt. Keep the
-- payment gate for historical bank/wallet orders and every reservation check.
CREATE OR REPLACE FUNCTION monji_order_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."subtotal" IS DISTINCT FROM OLD."subtotal" OR NEW."shippingCharge" IS DISTINCT FROM OLD."shippingCharge" OR NEW."total" IS DISTINCT FROM OLD."total" OR NEW."currency" IS DISTINCT FROM OLD."currency" OR NEW."paymentMethod" IS DISTINCT FROM OLD."paymentMethod" OR NEW."deliveryPending" IS DISTINCT FROM OLD."deliveryPending" THEN
    RAISE EXCEPTION 'Historical order amounts and payment method are immutable' USING ERRCODE='23514';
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
        NEW."paymentMethod"='COD' OR (NEW."paymentMethod"<>'ARRANGED' AND (SELECT COALESCE(SUM("amount"),0) FROM "PaymentEntry" WHERE "orderId"=NEW."id") < NEW."total") OR
        NEW."stockDeductedAt" IS NULL OR NEW."restockedAt" IS NOT NULL OR NEW."reservationExpiresAt" IS NULL OR NEW."reservationExpiresAt" <= now() THEN
        RAISE EXCEPTION 'Owner approval, valid stock reservation and applicable payment verification required' USING ERRCODE='23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
