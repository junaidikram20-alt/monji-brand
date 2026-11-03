# Manual sales, receipts and customer balances

## Owner workflow

On `/admin/inventory`, use **Stock Out → Manual Sale** after selecting bag size, product, quantity and date. Enter the negotiated selling price per bag, the amount actually received (enter `0` explicitly for an unpaid sale), payment method and a unique sale reference. Customer name and phone are optional. Live calculations show the sale total and outstanding balance. The negotiated price never changes the product's storefront price.

Open **Manual Sales & Customer Balances** from Inventory or the dashboard. Each sale links to a detail page with immutable bag/price snapshots, payment status, balance and payment history. Record later receipts there; they never deduct stock again.

Payment corrections use a linked full reversal/refund of the original receipt, with a date and required reason. Record a replacement receipt separately when appropriate. To correct a sale's quantity or price, reverse its receipts, reverse the sale **only when the bags are physically returned**, and record the corrected sale. Sale reversal restores the original bags once. This task does not add partial item returns or silently editable financial documents.

## Accounting definitions

- Sale total = actual negotiated unit price × whole bags sold. Integer paisa arithmetic and PostgreSQL decimals preserve exact amounts. Aggregate report arithmetic uses an isolated 64-digit decimal constructor, without changing checkout's decimal configuration; a regression test verifies that very large period totals retain their paisa after reversals.
- Received = sum of positive receipts and negative linked payment reversals. An initial zero received creates no payment entry.
- Outstanding = sale total minus net received for an unreversed sale; a reversed sale has no remaining receivable.
- Unpaid means zero net receipts; Partially Paid means receipts between zero and the sale total; Paid means the full sale total has been received. Reversed is shown separately.
- Period dates are inclusive business dates. They default to the current month through today's Pakistan business date. Sales are booked by sale date; sale returns reduce sales on the reversal date. Receipts and refunds are reported by their own payment dates. A later refund of an older sale can therefore make the selected period's net sales or net receipts negative; the financial formatter supports signed values.
- Current outstanding balances include all dates and are labelled as current, independently of the selected reporting period. The history likewise shows all sales with current payment status; date filters apply to the period summaries.
- Customer balances are grouped by matching normalized phone numbers. Without a phone number, each sale remains separate so people sharing a name are not silently merged.
- Website orders and their existing payment-verification ledger are excluded from these manual-sale figures. Unpaid sales are never treated as money received.

## Integrity and security

`createManualSale` resolves the existing product/25 kg or 50 kg variant in PostgreSQL. An owner-checked serializable transaction locks the variant and atomically creates the sale, item snapshot, stock movement, optional initial receipt and audit entry. Only available stock is deducted; reserved stock is preserved. Missing variants and insufficient stock reject the entire transaction. No variants or prices are automatically created.

Later receipts and all reversals lock the sale and validate current ledger totals inside a serializable transaction. Receipts exceeding the outstanding amount, invalid dates, duplicate reversals and attempts to receive money against a reversed sale are rejected. UUID operation keys plus request hashes protect retries; sale references are also unique. Changed payloads cannot reuse a committed operation key.

Financial records live in five separate tables: `ManualSale`, `ManualSaleItem`, `ManualSalePayment`, `ManualSaleReversal` and `ManualSaleReturn`. Financial documents have owner attribution and actual creation timestamps, alongside the owner-entered business date. Database append-only triggers reject updates and deletes. Items link to their deduction movements; return records link each original item to its separate restock movement. Existing inventory movements remain append-only adjustments with descriptive sale references, without becoming payment records.

Both new pages inherit the protected owner layout and call `adminContext`. Every new server action calls `requireOwner`; every service independently verifies owner status inside its transaction. Existing session, MFA and owner-registration restrictions remain in place.

## Modified files

Database and services:

- `prisma/schema.prisma`
- `prisma/migrations/202610290001_manual_sales/migration.sql`
- `src/lib/manual-sales.ts` (new)
- `src/services/manual-sales.ts` (new)
- `src/services/admin-readiness.ts`
- `src/lib/action-state.ts`
- `src/lib/inventory.ts`

Owner UI and actions:

- `src/app/admin/actions.ts`
- `src/app/admin/manual-sale-actions.ts` (new)
- `src/components/admin/inventory-form.tsx`
- `src/components/admin/sale-ledger-form.tsx` (new)
- `src/components/admin/manual-sales-summary.tsx` (new)
- `src/app/admin/(protected)/page.tsx`
- `src/app/admin/(protected)/inventory/page.tsx`
- `src/app/admin/(protected)/inventory/sales/page.tsx` (new)
- `src/app/admin/(protected)/inventory/sales/[id]/page.tsx` (new)
- `messages/admin.en.json`
- `messages/admin.ur.json`

Verification:

- `tests/unit/manual-sales.test.ts` (new)
- `tests/integration/manual-sales.ts` (new)
- `tests/integration/database.ts`
- `tests/admin-e2e/manual-sales.spec.ts` (new)
- `docs/MANUAL_SALES_AND_BALANCES.md` (this report)

## Actual verification

- `npx.cmd vitest run --maxWorkers=2`: **216 passed**, 19 files.
- `npx.cmd tsx scripts/database-test-runner.ts --browser manual-sales.spec.ts inventory-form.spec.ts inventory.spec.ts inventory-runtime.spec.ts master.spec.ts workflow.spec.ts`: **69 PostgreSQL checks and 10 Chromium browser scenarios passed**, including existing checkout, offline-order, authentication, MFA/session and inventory regressions. The isolated cluster stopped cleanly.
- The browser suite initially caught a negative-financial-value formatting error; it was corrected with a manual-ledger formatter without changing checkout formatting. The full selected rerun above passed after the fix.
- The manual-sale scenario verifies 25 kg/50 kg deductions, negotiated prices, unpaid sales, partial/final receipts, overpayment rejection, payment reversals, sale reversal, unchanged storefront prices, anonymous access rejection, Urdu, themes and mobile layout. It uses only isolated fixture data.
- `npm.cmd run build`: passed, including TypeScript compilation.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed.
- `npm.cmd run db:validate`: passed.
- Final focused run, `npx.cmd tsx scripts/database-test-runner.ts --browser manual-sales.spec.ts`: **69 PostgreSQL checks and the expanded manual-sale browser scenario passed** against the final build. The scenario additionally checked Urdu/mobile sale-entry overpayment validation and recorded a later receipt in Urdu/mobile without another stock deduction. The isolated cluster stopped cleanly.

## Local database setup

The existing ten migrations were confirmed applied before proceeding. Only the new additive `202610290001_manual_sales` migration was applied to the configured local PostgreSQL database using Prisma's migration application command. No database reset or data migration was performed.

Read-only checksums before and after confirm that existing Product, ProductVariant, Order, OrderItem, StockMovement and PaymentEntry rows are unchanged. All five newly created manual-sale tables are empty. No sales, prices, stock or receipts were invented in the business database. `npm.cmd run admin:check` returns **READY**, confirming connectivity, required migrations, auth schema and exactly one credentialed owner.

No checkout source was changed, and nothing was pushed to GitHub or deployed to hosting.
