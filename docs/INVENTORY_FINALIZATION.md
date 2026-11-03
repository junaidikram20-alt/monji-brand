# Simple Inventory Dashboard: Corrections and Safe Resets

## Task completed

The main Inventory table reads existing Product / ProductVariant records and shows one row per product, with separate 25 kg and 50 kg available-bag columns and compact Edit Stock / Reset Stock controls. Zero balances stay visible. A missing variant is shown as unconfigured rather than creating another variant or inventing a balance.

Stock In and Stock Out keep product, bag size, quantity and date first. Existing optional financial/customer fields are grouped inside a collapsed details section. Their database and precise nullable-money calculations remain unchanged. Blank payment amounts are not converted into recorded zero payments.

Edit Stock reviews a fresh server-signed variant snapshot and requires a positive whole-number corrected balance and a reason. The transaction **sets** the selected balance to the corrected quantity and appends the actual difference to the stock ledger. For example, isolated tests verify 500 → 300 creates a -200 adjustment, not an addition of 300. Zeroing uses the separate two-confirmation Reset Stock flow, including exactly `RESET`, so Edit cannot bypass reset confirmation.

Reset Stock preserves product data, prices, images, orders and history. Its existing signed two-stage proof, stale-state checks, row locking and operation idempotency are retained. Editing and resetting either bag size never updates the other variant.

Reset All is now inside the small Inventory Actions menu next to the table. Its production prohibition, explicit development/testing configuration, exact database identity, owner authorization, reservation/order guards, restore-verified backup and exact `RESET ALL INVENTORY` confirmation remain enforced.

History stays collapsed under View History and includes effective date, product, bag size, operation, signed ledger quantity and remaining available balance. It paginates 30 records at a time. Remaining balances use recording order and the existing ledger; dispatch is not deducted from available stock a second time after reservation. Current table balances are independent of history pagination. CSV export remains available.

## Confirmed causes and diagnosis

- The original table iterated variants directly, producing separate rows for each bag size. The replacement iterates products, locating each existing 25/50 kg variant by its identity.
- Reset UI set its busy flag before awaiting a server action and only cleared it when that promise settled. A stalled request could therefore leave loading and cancellation blocked indefinitely. The new stock dialog permits cancelling read-only reviews and ignores their late responses; request deadlines release loading states and show an explicit warning if completion is uncertain. A reload is offered before retrying a timed-out operation.
- PostgreSQL row locks had no explicit lock/statement deadline inside the inventory transactions. Inventory mutations now use a 3-second lock timeout and a 10-second statement timeout, with retryable feedback. A separate connection holding an actual PostgreSQL row lock is tested; it cannot leave the owner waiting indefinitely.
- Reservation warnings in the configured business database were genuine. Read-only inspection found three reserved bags attached to two active orders: confirmed `MJ-08A71BB6E91FB5FA0D69` and pending `MJ-14A9CA6DE2D63CBD0147`. They were not cancelled, released or modified. Dialogs now return the actual selected variant's blocking references and View Order links. A reservation with no matching active order requires reconciliation rather than being silently cleared.
- Reset All was disabled because `MONJI_ENABLE_TEST_RESET` was false/unset and `MONJI_RESET_TARGET` was unset. Those settings were not changed against the business database. Production remains blocked even if the development flags are supplied.

## Database protection

No schema changes or migrations were needed for this inventory task. Corrections use the existing append-only StockMovement ledger and owner audit log. No production/business inventory was edited or reset during verification. Read-only before/after checksums cover products, variants, images, categories, orders/items, stock history, sales/items/payments, payment entries and owner accounts.

Every action authenticates the owner on the server, then checks the current owner role within its transaction. Final writes lock and re-read the selected variant. Reviews also bind the stock revision and movement count, detecting an intervening change even if quantity later returns to the same value. Duplicate operations cannot clear or correct newly received stock a second time.

Client request timeout is not a claim that a write was cancelled: an interrupted network response may hide an operation that already completed. The owner is told to reload and check history. Server-side operation keys protect retries.

## Files modified for this task

- `src/app/admin/(protected)/inventory/page.tsx`
- `src/components/admin/product-stock-controls.tsx` (replaces the old `delete-inventory.tsx` component)
- `src/components/admin/simple-stock-form.tsx`
- `src/components/admin/reset-all-inventory.tsx`
- `src/lib/inventory-clear.ts`, `src/lib/inventory-request.ts`
- `src/services/inventory-clear.ts`, `src/services/inventory-limits.ts`, `src/services/inventory-history.ts`
- `src/services/inventory.ts`, `src/services/inventory-reset.ts`
- `src/app/admin/inventory-clear-actions.ts`, `src/app/admin/simple-actions.ts`, `src/app/admin/reset-actions.ts`
- `messages/admin.en.json`, `messages/admin.ur.json`, `src/app/globals.css` (scoped inventory styles)
- `tests/unit/inventory-request.test.ts`, `tests/unit/product-stock-controls.test.tsx`
- `tests/integration/inventory-correction.ts`, `tests/integration/inventory-clear.ts`, `tests/integration/database.ts`
- `tests/admin-e2e/inventory-clear.spec.ts`, `tests/admin-e2e/inventory-financials.spec.ts`, `tests/admin-e2e/simple-shop.spec.ts`
- `tests/reset-e2e/all-inventory-reset.spec.ts`, `playwright.reset.config.ts` (separate private output directory)
- This report; private read-only verification scripts/evidence are in the existing Git-ignored `.local-test-db/` directory.

Existing Website Content Manager work was preserved. Inventory changes do not modify product CRUD, pricing, checkout, WhatsApp ordering or authentication logic.

## Verification

Actual verification results:

| Check | Result |
| --- | --- |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd run build` | Passed; two existing Turbopack warnings concern private backup tracing patterns |
| `npx.cmd prisma validate` | Passed |
| `npm.cmd run test -- --maxWorkers=2` | 263 tests passed in 30 files |
| `npm.cmd run test:database -- --cms --browser` | 107 PostgreSQL checks passed; 15 production browser scenarios passed; one test's trace cleanup failed because parallel suites shared an artifact directory |
| `npm.cmd run test:database -- --cms --browser --grep 'owner order decisions en' --output .local-test-db/inventory-finish-reruns` | The affected order scenario passed on its own; all 16 unique production scenarios are now verified across the runs |
| `npm.cmd run test:database -- --reset-browser` | Development-only Reset All scenario passed, including two genuine backups restored with all 35 table fingerprints matching |
| Read-only business-record comparison | Passed: original business records unchanged |
| `npm.cmd run admin:check` | READY |

In total, **17 unique browser scenarios were verified across the suites and rerun**. This is not a claim that the artifact-collision invocation exited successfully. The Reset All suite now has a separate private output directory to prevent that collision. Earlier outdated table/menu selectors were also corrected to follow the new interface.

Tests cover independent 25/50 kg balances, blank/filled optional amounts, both reset confirmations and cancellation, exact confirmation text, stale proofs, stock re-entry after reset, edit deltas, owner-only access, real blocking references, PostgreSQL lock timeouts, never-settling UI requests, history pagination, duplicate requests, products/categories, order decisions, WhatsApp ordering, English/Urdu and mobile layouts. The new row dialogs were tested in both locales. Desktop and Urdu/mobile inventory screenshots were inspected.

Tests use isolated PostgreSQL databases; genuine backup tests use a dedicated development-only fixture database and restore into independent temporary PostgreSQL clusters. Screenshots are retained under `.local-test-db/inventory-finish-evidence/` and remain ignored by Git.

## Owner actions required

Normal stock receipts, sales and unreserved-variant corrections/resets need no additional configuration. To correct or reset a blocked variant, first resolve the linked orders through the existing Orders workflow. Do not alter reservation records directly.

Only if a database is deliberately designated for development/testing should its private environment set `MONJI_ENABLE_TEST_RESET=true` and `MONJI_RESET_TARGET` to that database's exact name. The feature still verifies identity and a genuine backup and blocks active orders/reservations before offering final confirmation. This is not a production reconciliation workflow.

No push or deployment was performed.
