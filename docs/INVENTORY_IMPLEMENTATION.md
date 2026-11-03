# Inventory implementation

## Existing behavior inspected

Products, categories, 25/50 kg variants, independent prices, discounts, images and bilingual copy already have owner editors. `stockBags` is the available-to-purchase balance: checkout atomically decrements it, writes an order movement and allocates order items; cancellation/expiry restores it once. Serializable transactions and conditional updates prevent overselling. Payment verification never confirms an order automatically. Reservations have a configurable expiry, but previously expiry could release orders with unresolved payment claims. Existing movements lack receipt metadata, physical/reserved balances, dispatch consumption, immutability, inventory screens, threshold alerts and exports.

## Minimum extension

Keep `stockBags` and all historical order prices intact. Add reserved bags; physical bags are `stockBags + reservedBags`. Existing order/items and their reserve/release flags remain the reservation record. Add a dispatch timestamp for exactly-once consumption. Extend the existing movement ledger with a movement type, physical delta, effective date, supplier and reference. Preserve original rows and reconstruct baseline/legacy dispatch entries from actual persisted balances and order history; do not seed stock or prices. Make the ledger append-only after migration.

Add per-variant thresholds and transition-based alert state, owner-only inventory pages/actions/CSV, receipt/loss forms and filters. Customer stock still comes from `stockBags`, so no incompatible catalog/cart API change is required. Expiry must skip unresolved claims as well as verified funds; owner review or extension resolves such reservations. Only dispatch consumes reserved physical stock. All mutations recheck ownership inside a serializable transaction.

The migration is additive and reviewed/tested on isolated PostgreSQL before applying to the configured local database. No reset, deletion, new rice weights, default business prices or fabricated stock is allowed. Existing template text is updated to Bag / توڑا without renaming internal API keys. English/Urdu, RTL and both themes use the existing admin components/styles.

## Owner operating procedure

Open `/admin/inventory` after signing in with the existing owner account. Choose the product and 25/50 kg bag variant in **Add Stock**, enter an integer number of bags, date and reason, then optional supplier/reference/notes. **Stock Out** records a documented physical loss or correction; it cannot consume bags reserved for customers. Existing product editors also link to Inventory and display available, reserved and physical balances. Product/category creation, prices, discounts, images and descriptions retain their existing editors.

Set each variant's low-stock threshold in its inventory row. A positive available count strictly below that threshold is low; zero is out of stock. Threshold zero disables the positive-stock warning, while out-of-stock warnings remain enabled. Alerts are generated on state transitions, not every visit, and rearm after recovery. They appear in Notifications with a product/variant link.

Balances and kilogram totals always show current inventory. Category/product/search/weight filters narrow the stock view. Date and movement-type filters apply to the ledger; date filters also narrow dispatched totals. Date input and ledger timestamps use UTC. Movement quantity is signed; reservation/release rows have physical delta zero, while receipts/losses/dispatch affect the physical balance. Effective date and actual recorded timestamp are both retained. The ledger cannot be edited/deleted; use a compensating stock receipt/loss with an explanation.

History is paginated at 100 movements. CSV exports use all matching movements, not just the visible page, with a 10,000-row cap; narrow date filters for larger histories. Reports contain both English/Urdu product/category names, bag weights, signed quantities, physical changes, movement weight, supplier, reference, notes, actor and order. UTF-8 BOM supports spreadsheet imports; quoted/escaped cells protect CSV integrity and formula-like text is neutralized. Reports require fresh owner/session/MFA/zero-trust authorization and are not cached publicly.

Checkout reserves bags atomically and validates current database prices/discounts. Cancellation or eligible unpaid expiry releases only the active reservation. Unresolved claims (`SUBMITTED_UNVERIFIED`, `MISMATCH`, `INFORMATION_REQUESTED`) and verified funds prevent automatic release: the owner must review/reject, extend or explicitly cancel safely. Payment verification does not deduct stock or confirm an order. Explicit confirmation retains allocation; dispatch consumes reserved physical stock once. Reservation duration remains configurable in Settings.

## Migration and local setup

`202610280001_inventory` preserves existing available balances, prices, order snapshots, stock movement IDs and recorded quantities. It derives active reserved bags from existing order items and statuses, reconstructs historical dispatches from persisted orders/history, and adds an explicitly labeled opening reconciliation only when existing balance and movement totals differ. Unknown legacy dispatch times use the existing order update time and are labeled accordingly. Historical order snapshots are not rewritten. Editable saved descriptions, website copy and image alt text have only the obsolete packaging terms normalized.

The real configured local database was inspected read-only before migration: one owner, zero variants, zero movements and zero orders. No business stock or prices were seeded. After schema application, restart any already-running development server once to reload the generated Prisma client. Do not start a second `next dev` for this checkout. This is local development integration, not a deployment.

## Files changed

| Area | Files |
| --- | --- |
| Data model/migration | `prisma/schema.prisma`, `prisma/migrations/202610280001_inventory/migration.sql` |
| Stock calculation, validation, reporting | `src/lib/inventory.ts`, `src/services/inventory.ts` |
| Existing reservation/dispatch/stock integration | `src/services/orders.ts`, `src/services/order-management.ts`, `src/services/catalog-admin.ts`, `src/services/admin-readiness.ts` |
| Owner actions/navigation/screens | `src/app/admin/actions.ts`, `src/app/admin/(protected)/inventory/page.tsx`, `src/app/admin/inventory/export/route.ts`, `src/app/admin/(protected)/layout.tsx`, `src/app/admin/(protected)/page.tsx`, `src/app/admin/(protected)/products/[id]/page.tsx`, `src/app/admin/(protected)/orders/[id]/page.tsx`, `src/app/admin/(protected)/notifications/page.tsx`, `src/components/admin/discount-targets.tsx` |
| Packaging and responsive presentation | `messages/en.json`, `messages/ur.json`, `messages/store.en.json`, `messages/store.ur.json`, `messages/admin.en.json`, `messages/admin.ur.json`, `src/components/store/product-detail.tsx`, `src/components/store/cart-view.tsx`, `src/app/[locale]/order/[reference]/page.tsx`, `src/app/[locale]/layout.tsx`, `src/lib/local-product-images.ts`, `src/app/globals.css` |
| Tests | `tests/unit/inventory.test.ts`, `tests/unit/orders.test.ts`, `tests/unit/product-selection.test.tsx`, `tests/unit/admin-authorization.test.ts`, `tests/integration/inventory.ts`, `tests/integration/inventory-migration.ts`, `tests/integration/database.ts`, `scripts/database-test-runner.ts`, `tests/admin-e2e/inventory.spec.ts`, `tests/admin-e2e/workflow.spec.ts`, `tests/e2e/business-products.spec.ts` |
| Documentation | `docs/INVENTORY_IMPLEMENTATION.md` |

## Final verification — 28 October 2026

| Check | Actual result |
| --- | --- |
| Lint, TypeScript and production build | Passed; `/admin/inventory` and its export route are included. |
| Vitest | 158 tests passed in 15 files, including quantity controls, terminology, validation, calculations and authorization before any database/upload access. |
| Legacy-data migration fixture | Passed on a separate isolated PostgreSQL database: existing pending/shipped orders, available balances and original movement IDs/quantities/timestamps preserved; active reservations, dispatch/opening reconciliation and saved bilingual packaging copy verified. |
| PostgreSQL integration | 39 checks passed, including 25/50 kg receipts, independent balances/weights, losses, protected reservations, expiry, cancellation, confirmation, dispatch retries, concurrent checkout, overselling prevention, threshold/out-of-stock deduplication, immutable history and financial snapshots. |
| Authenticated production-browser suite | 6 scenarios passed: inventory forms/thresholds/filtered CSV, live customer availability, stock and prices in cart/checkout, payment review/explicit confirmation, unauthorized inventory page/export/actions, owner session/MFA/logout, English/Urdu/RTL, both themes, and 390/768/1440 px inventory layouts. |
| Public storefront regressions | 18 desktop/mobile checks passed in the existing no-database preview mode. Includes all four category previews, Bag terminology, responsive size switching, business addresses, navigation, cart safety and Urdu/dark mode. This suite does not create real business records. |
| Actual local database migration | Applied `202610280001_inventory` successfully without reset. All seven migrations are finished. Final read-only counts: one owner, zero variants, zero movements, zero orders. |
| Actual local auth readiness | `npm.cmd run admin:check` reports `READY`. Existing owner credentials were never accessed or replaced. |

Browser testing exposed an accessible-label issue and mobile inventory overflow; both were fixed. Existing browser expectations were updated for the approved Bag labels, and fixture login rate-limit state is reset only inside the explicitly isolated test database. Final runs have no failing tests.

No implementation blockers remain. The owner must create real products/variants and enter real arrivals through the dashboard before stock can be sold. Restart an already-running development server once after this schema/client change. No real stock quantities, prices, suppliers or payments were invented. No business records were deleted, credentials printed, GitHub push or deployment performed.
