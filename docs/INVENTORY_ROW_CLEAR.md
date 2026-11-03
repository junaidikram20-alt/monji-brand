# Single-row inventory clear

Each inventory row has one red-outlined **Delete Inventory** button in a new Actions column. The existing inventory table, Stock In/Stock Out forms and selection order remain intact. Empty rows retain a disabled button.

The first modal shows the database product name, bag size and current bag count, with Cancel and Continue. Continue calls the server to validate that review and issue a second-stage confirmation. The second modal shows the same selection, warns about clearing only its balance, and requires exactly `DELETE` before enabling the final action. Cancel/Escape closes either step without changing inventory. English/Urdu and light/dark styles are supported.

The two server stages use purpose-specific HMAC-signed tokens bound to the authenticated owner, variant, quantity, reserved quantity, variant update time, ledger count and a unique operation ID. They expire after five minutes. A first-stage token cannot be used as final confirmation. Every Server Action requires the current owner session and existing MFA/boundary checks; every database transaction rechecks owner privilege.

The final serializable transaction locks only the selected variant, checks for an already completed operation, rechecks the exact reviewed snapshot and blocks reserved bags or active/unresolved order allocations. Changed stock requires a fresh review and both confirmations, including a change that returns the bag count to its former value. No order is cancelled automatically.

Success sets only that variant's available stock to zero and appends an ADJUSTMENT movement with matching negative physical delta. The audit records owner identity, variant, bag size, previous/new quantities, business date and exact timestamp. The movement uses the Pakistan business date consistently with other inventory adjustments. Products, descriptions, prices, images, sales and previous movements remain. Duplicate/concurrent submissions create only one adjustment; replaying a completed operation cannot clear newly received bags.

The inventory and storefront paths are revalidated and the client refreshes immediately. The selected row displays zero and Out of Stock. No schema change, migration, reset, environment setting or additional menu is required.

## Verification

- 235 unit tests passed, including the new token ownership, signature, stage and expiry checks.
- 91 PostgreSQL integration checks passed, including six row-clear scenarios, plus the existing isolated migration/reset/offline suites.
- Production build, TypeScript and lint passed. The pre-existing nonblocking development-backup tracing warning remains.
- All 13 browser regression scenarios passed. The two new row-clear scenarios cover English/desktop and Urdu/mobile: cancellation at both confirmations, incorrect text, changed stock requiring a new two-step review, selected-variant-only clearing, immediate zero/Out of Stock rendering, preserved product details, active reservation protection and replay of the actual final Server Action without owner cookies returning UNAUTHORIZED.
- Screenshot review found table-inherited no-wrap styling clipping a modal warning. The dialog now explicitly wraps text. After this and the business-date alignment, the final build/lint and all 91 database checks passed again; both focused row-clear browser scenarios passed again with explicit modal overflow checks. Final English/Urdu screenshots were visually inspected.
- Evidence is retained in `.local-test-db/inventory-clear-final/`: `inventory-clear-confirm-en.png`, `inventory-clear-confirm-ur.png`, `full-regression-last-run.json` and `focused-last-run.json`. Both test result files report no failures.

All cleared stock and created orders are isolated test fixtures. No real business inventory is cleared by implementation or testing. Read-only before/after counts and checksums verified that existing real products, variants, images, categories, orders/items, movements, manual sales/payments, payment entries, audit records and owner accounts were unchanged.

## Changed files

- `src/app/admin/(protected)/inventory/page.tsx` — Actions header and row button.
- `src/components/admin/delete-inventory.tsx` — two responsive confirmation dialogs and result feedback (new).
- `src/app/admin/inventory-clear-actions.ts` — three owner-only Server Actions (new).
- `src/services/inventory-clear.ts` — snapshot validation, transactional clear and audit (new).
- `src/lib/inventory-clear.ts` — shared result types (new).
- `src/lib/inventory-clear-token.ts` — signed, staged, expiring confirmation tokens (new).
- `src/app/globals.css` — scoped red outline and modal styles only.
- `messages/admin.en.json`, `messages/admin.ur.json` — bilingual labels and safety messages.
- `tests/unit/inventory-clear-token.test.ts`, `tests/integration/inventory-clear.ts`, `tests/admin-e2e/inventory-clear.spec.ts` — new regression tests.
- `tests/integration/database.ts`, `playwright.admin.config.ts` — register new checks.
- `tests/admin-e2e/simple-shop.spec.ts` — existing table assertion updated from four to five columns.
- `docs/INVENTORY_ROW_CLEAR.md` — this report.

No Stock In/Stock Out component, ordering implementation, product editor or database schema was changed. No Git push or deployment was performed.
