# Optional inventory purchase and sale details

The existing two inventory cards, product/bag/quantity selection, four-column balance table, button labels and styling remain. The form order is Rice Product → Bag Size → Quantity → Date → optional details → submit. The date defaults to the current Pakistan business date and is validated on the server. Each form resets its own quantity/date/details after success and retains its own selected product and bag size.

Stock In adds optional purchase price per bag and amount paid to supplier, with read-only total purchase value and remaining supplier balance. Stock Out adds optional selling price per bag, amount received, customer name and phone, with read-only total sale value and remaining customer balance.

All financial/customer inputs may be blank. Blank amounts remain NULL (unrecorded), never zero. Price × bag count calculates the total using integer paisa arithmetic. Balance is calculated only when both total and paid/received amount are known. Explicitly entered zero is recorded as zero. Price-only or payment-only entries are allowed; an unknown balance stays blank with a translated “Not recorded” placeholder. Negative/malformed amounts and payments exceeding a known total are rejected.

The server recalculates totals and balances; submitted read-only values are ignored. The optional values are stored in a new `InventoryFinancialDetails` table linked one-to-one to the stock movement. The same owner-authorized serializable transaction records the details and stock movement. No financial row is fabricated for an entirely blank optional section. Existing stock idempotency and reservation protection remain; altered retries cannot rewrite financial details or attach amounts to an already saved stock-only operation. Recorded financial details are append-only and owner-attributed through their movement/audit trail.

No new payment entry or duplicate manual-sale stock deduction is generated. Storefront prices and the existing financial ledgers are not rewritten. No Products, Categories, Cart, checkout or WhatsApp implementation files were changed.

## Database safety

Migration `202610310001_optional_inventory_financials` creates only the new table, constraints and append-only trigger. It was applied locally without resetting PostgreSQL. Read-only row counts and checksums taken before and after verified that existing products, variants, images, categories, orders, order items, stock movements, manual sales/items/payments, verified payment entries, audit rows, users and accounts remained unchanged. `admin:check` reports READY.

## Verification

- 231 unit tests passed, including six new optional-amount calculation/validation tests.
- 85 PostgreSQL integration checks passed, including four new optional-financial checks, plus the existing isolated migration and reset/offline suites.
- TypeScript, lint, Prisma validation and production build passed. The build retains the pre-existing nonblocking development-backup tracing warning.
- All 11 browser scenarios passed. The two new inventory cases verified English/desktop and Urdu/mobile, both bag sizes with every optional field blank, valid purchase/sale prices, partial payments, price-only entries, explicit zero, overpayment prevention, independent form state, persisted balances, unchanged standard prices and responsive layout. The existing Categories, shop/order/WhatsApp and owner/security cases also passed.
- Screenshots were visually inspected and retained in `.local-test-db/inventory-optional-final/inventory-optional-en.png` and `inventory-optional-ur.png`; `last-run.json` records no failed tests. All test stock, prices, customers and payments are isolated fixtures; none was inserted into the real business database.

## Changed files

- `src/components/admin/simple-stock-form.tsx`
- `src/app/admin/(protected)/inventory/page.tsx`
- `src/app/admin/simple-actions.ts`
- `src/lib/stock-financials.ts` (new)
- `src/lib/action-state.ts`
- `src/services/inventory.ts`
- `src/services/admin-readiness.ts`
- `prisma/schema.prisma`
- `prisma/migrations/202610310001_optional_inventory_financials/migration.sql` (new)
- `messages/admin.en.json`, `messages/admin.ur.json`
- `tests/unit/stock-financials.test.ts` (new)
- `tests/integration/stock-financials.ts` (new)
- `tests/integration/database.ts`
- `tests/admin-e2e/inventory-financials.spec.ts` (new)
- `tests/admin-e2e/simple-shop.spec.ts` (existing field-order assertion updated)
- `playwright.admin.config.ts`
- `docs/OPTIONAL_INVENTORY_AMOUNTS.md` (this report)

No Git push or hosting deployment was performed.
