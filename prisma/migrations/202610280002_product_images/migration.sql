BEGIN;
ALTER TABLE "ProductImage" ADD COLUMN "packagingWeightKg" INTEGER;
UPDATE "ProductImage" i SET "packagingWeightKg"=v."weightKg" FROM "ProductVariant" v WHERE v.id=i."variantId";
ALTER TABLE "ProductImage" ADD CONSTRAINT "image_approved_bag_weight" CHECK ("packagingWeightKg" IS NULL OR "packagingWeightKg" IN (25,50));
CREATE FUNCTION monji_image_variant_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW."variantId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "ProductVariant" v WHERE v.id=NEW."variantId" AND v."productId"=NEW."productId" AND (NEW."packagingWeightKg" IS NULL OR v."weightKg"=NEW."packagingWeightKg")) THEN
  RAISE EXCEPTION 'Image must match its product and approved bag variant' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER product_image_variant_guard BEFORE INSERT OR UPDATE ON "ProductImage" FOR EACH ROW EXECUTE FUNCTION monji_image_variant_guard();
COMMIT;
