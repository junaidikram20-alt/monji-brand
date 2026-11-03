-- Additive only: existing orders and their historical events remain unchanged.
ALTER TABLE "Order" ADD COLUMN "deliveredAt" TIMESTAMP(3);

-- Preserve financial immutability and owner/payment/reservation confirmation
-- gates while allowing the simplified Confirmed -> Delivered transition.
CREATE OR REPLACE FUNCTION monji_order_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."subtotal" IS DISTINCT FROM OLD."subtotal" OR NEW."shippingCharge" IS DISTINCT FROM OLD."shippingCharge" OR NEW."total" IS DISTINCT FROM OLD."total" OR NEW."currency" IS DISTINCT FROM OLD."currency" OR NEW."paymentMethod" IS DISTINCT FROM OLD."paymentMethod" OR NEW."deliveryPending" IS DISTINCT FROM OLD."deliveryPending" THEN
    RAISE EXCEPTION 'Historical order amounts and payment method are immutable' USING ERRCODE='23514';
  END IF;
  IF OLD."deliveredAt" IS NOT NULL AND NEW."deliveredAt" IS DISTINCT FROM OLD."deliveredAt" THEN
    RAISE EXCEPTION 'Delivery timestamp is immutable' USING ERRCODE='23514';
  END IF;
  IF NEW."status" <> OLD."status" THEN
    IF NOT ((OLD."status"='PENDING' AND NEW."status" IN ('CONFIRMED','CANCELLED')) OR
      (OLD."status"='CONFIRMED' AND NEW."status" IN ('DELIVERED','PACKED','CANCELLED')) OR
      (OLD."status"='PACKED' AND NEW."status" IN ('DELIVERED','SHIPPED','CANCELLED')) OR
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
    IF NEW."status"='DELIVERED' AND (NEW."deliveredAt" IS NULL OR NEW."dispatchedAt" IS NULL OR NEW."restockedAt" IS NOT NULL) THEN
      RAISE EXCEPTION 'Delivery requires a timestamp and finalized dispatch' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
