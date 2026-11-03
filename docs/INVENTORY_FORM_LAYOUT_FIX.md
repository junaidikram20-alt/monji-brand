# Inventory stock form correction

The inventory page previously submitted a single combined product/packaging selector as `variantId`. It did not provide the requested independent bag-size and product fields. Both movement forms now have separate selectors, with bag size first.

## Implemented behavior

- Stock In: Bag Size, Rice Product, Number of Bags, Date, optional Supplier, optional Notes, Add Stock.
- Stock Out: Bag Size, Rice Product, Number of Bags, Date, required Reason, optional Notes, Remove Stock.
- Existing desktop two-column and mobile stacked styles are retained. Each field has an explicit accessible label. Both forms support English/Urdu and existing themes.
- Product choices come from PostgreSQL, including unpriced/draft products that may need an initial receipt. Only 25 kg and 50 kg are offered. An absent product/weight combination displays a translated error and cannot submit.
- The server resolves `productId` and `weightKg` using the existing compound unique relationship. It never trusts a submitted variant ID and never creates a variant for a stock operation.
- Both actions require an authenticated owner; the transaction checks the database owner again. Existing serializable transactions, row locking, idempotency, immutable movement records and audit entries are retained.
- Stock Out checks available bags, independently of reserved bags. It cannot consume order reservations. The form displays selected product, packaging, available quantity and the prospective remaining balance.
- Each successful form clears only its own inputs and rotates its operation key. Failed actions preserve entered details. Success messages identify product, size and quantity. Inventory and storefront caches are invalidated after a successful write.
- Dates default to the current Pakistan business date, including the period after local midnight but before UTC midnight. Future and invalid dates are rejected server-side.

## Files changed

Application:

- `src/app/admin/(protected)/inventory/page.tsx`
- `src/components/admin/inventory-form.tsx` (new)
- `src/app/admin/actions.ts`
- `src/lib/inventory.ts`
- `src/services/inventory.ts`
- `messages/admin.en.json`
- `messages/admin.ur.json`

Verification:

- `tests/unit/inventory.test.ts`
- `tests/integration/inventory-selection.ts` (new)
- `tests/integration/database.ts`
- `tests/admin-e2e/inventory-form.spec.ts` (new)
- `tests/admin-e2e/inventory.spec.ts`
- `tests/admin-e2e/master.spec.ts`
- `scripts/database-test-runner.ts`
- `docs/INVENTORY_FORM_LAYOUT_FIX.md` (this report)

The Windows fixture runner now starts/stops its isolated cluster through PostgreSQL's native `pg_ctl`. The dependency's taskkill-based lifecycle did not shut down cleanly. The new lifecycle is restricted to a generated `.local-test-db` directory and random non-5432 port. It creates only the two fixed fixture databases. It never operates on the business database.

## Verification

- `npx.cmd vitest run --maxWorkers=2`: 193 tests passed across 18 files.
- `npx.cmd tsx scripts/database-test-runner.ts`: 60 PostgreSQL integration checks and the additive inventory migration fixture passed, with clean cluster shutdown.
- `npm.cmd run build`: passed, including TypeScript compilation.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed.
- `npm.cmd run db:validate`: passed.
- Full owner browser suite: 10 of 11 scenarios passed. The existing inventory receipts/threshold/CSV scenario timed out waiting for its receipt status; its trace did not contain a completed browser recording. The new inventory form scenario, zero-history inventory, product/bag workflow, responsive presentation matrix and all authentication workflows passed.
- `npx.cmd tsx scripts/database-test-runner.ts --browser inventory-form.spec.ts inventory-runtime.spec.ts inventory.spec.ts master.spec.ts`: all 60 PostgreSQL checks and all four inventory-related browser scenarios passed; the cluster shut down cleanly. The formerly timed-out receipts/threshold/CSV scenario passed in 12.8 seconds, without further application changes. The first full-suite timeout is retained here as a verification limitation rather than reported as an entirely green full suite.

The new browser acceptance test has passed actual authenticated Stock In and Stock Out operations for both weights using isolated fixture products. It checks exact field ordering, separate controls, independent drafts/resets, success text, missing packaging, invalid quantities/dates, ledger attribution, balance totals, reserved-stock protection, Urdu operations, desktop columns and mobile stacking without horizontal overflow. Desktop/light and mobile/Urdu/dark screenshots were visually inspected.

Screenshots are retained in the ignored local folder `.local-test-db/inventory-form-review/`:

- `inventory-separate-selectors-desktop.png`
- `inventory-separate-selectors-urdu-mobile.png`

All test prices, stock receipts and reservations exist only in generated local fixture databases. No business prices, stock, orders or schema were changed. No deployment or Git push was performed.
