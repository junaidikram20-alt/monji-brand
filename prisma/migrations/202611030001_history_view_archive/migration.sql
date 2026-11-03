BEGIN;
CREATE TABLE "InventoryHistoryReset" (
  "id" TEXT PRIMARY KEY,
  "operation" TEXT NOT NULL UNIQUE,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "scopeProductId" TEXT,
  "affectedCount" INTEGER NOT NULL CHECK ("affectedCount">=0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "InventoryHistoryHidden" (
  "movementId" TEXT PRIMARY KEY REFERENCES "StockMovement"("id") ON DELETE RESTRICT,
  "resetId" TEXT NOT NULL REFERENCES "InventoryHistoryReset"("id") ON DELETE RESTRICT
);
CREATE INDEX "InventoryHistoryHidden_resetId_idx" ON "InventoryHistoryHidden"("resetId");
CREATE INDEX "StockMovement_createdAt_id_idx" ON "StockMovement"("createdAt","id");
CREATE TRIGGER history_reset_immutable BEFORE UPDATE OR DELETE ON "InventoryHistoryReset" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
CREATE TRIGGER history_hidden_immutable BEFORE UPDATE OR DELETE ON "InventoryHistoryHidden" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
COMMIT;
