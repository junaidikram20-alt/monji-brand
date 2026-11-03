-- Support bounded remaining-balance lookups, including equal-timestamp records.
CREATE INDEX "StockMovement_variantId_createdAt_id_idx" ON "StockMovement"("variantId","createdAt","id");
