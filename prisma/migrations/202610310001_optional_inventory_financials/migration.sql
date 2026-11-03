-- Additive only: no existing inventory, prices, orders or payment rows are changed.
CREATE TABLE "InventoryFinancialDetails" (
  "movementId" TEXT PRIMARY KEY,
  "unitPrice" DECIMAL(22,2),
  "total" DECIMAL(22,2),
  "amountPaid" DECIMAL(22,2),
  "balance" DECIMAL(22,2),
  "customerName" TEXT,
  "customerPhone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryFinancialDetails_movementId_fkey" FOREIGN KEY ("movementId") REFERENCES "StockMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InventoryFinancialDetails_amounts_check" CHECK (
    ("unitPrice" IS NULL OR "unitPrice">=0) AND ("total" IS NULL OR "total">=0) AND
    ("amountPaid" IS NULL OR "amountPaid">=0) AND ("balance" IS NULL OR "balance">=0) AND
    (("total" IS NULL AND "unitPrice" IS NULL) OR ("total" IS NOT NULL AND "unitPrice" IS NOT NULL)) AND
    (("balance" IS NULL AND ("total" IS NULL OR "amountPaid" IS NULL)) OR
     ("balance" IS NOT NULL AND "total" IS NOT NULL AND "amountPaid" IS NOT NULL AND "balance"="total"-"amountPaid"))
  )
);
CREATE TRIGGER inventory_financial_details_immutable BEFORE UPDATE OR DELETE ON "InventoryFinancialDetails" FOR EACH ROW EXECUTE FUNCTION monji_append_only();
