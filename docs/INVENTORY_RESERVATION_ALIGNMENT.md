# Inventory reservation diagnosis and layout correction

## Result

Only the Reset Stock presentation and the existing four-column inventory table were changed. A blocked reset now shows one warning and View Order / Cancel. Unblocked variants retain the existing two-confirmation workflow. Headers and rows share explicit table column widths; quantities and action groups are centered, products left-aligned. Mobile buttons stack within the Actions column.

## Read-only business-data diagnosis

Order `MJ-08A71BB6E91FB5FA0D69` is CONFIRMED. It was created on 2026-10-30 and confirmed on the same day. It has no dispatch, release or restock record. Its Kainat Kacha 25 kg item reserves one bag.

The selected variant has 268 available bags and 1 reserved bag. Its physical ledger balance is 269, exactly equal to available plus reserved. Stock is not counted twice. The order's `stockDeductedAt` records allocation from available stock; it does not mean physical dispatch has occurred.

The pending reservation expiry has passed, but the existing expiry process intentionally applies only to PENDING orders. Confirmation keeps a valid allocation until fulfilment or another legitimate lifecycle transition. This reservation is valid, not stale. No backend lifecycle correction or business-data mutation was appropriate.

Owner action: use View Order. If genuinely fulfilling this order, follow its existing Confirmed → Packed → Shipped workflow as those events actually occur. Shipping consumes the reservation and physical stock once, without subtracting the already allocated bag from available stock again. Do not mark it shipped merely to permit a reset. Until the order is legitimately resolved, reset must remain blocked.

## Files modified

Production:

- `src/components/admin/product-stock-controls.tsx`: compact reset-only summary, one localized blocking message, View Order / Cancel controls.
- `src/app/admin/(protected)/inventory/page.tsx`: shared four-column colgroup.
- `src/app/globals.css`: scoped table alignment, responsive compact controls, reset-dialog spacing.
- `messages/admin.en.json`: current-stock and compact reservation messages.
- `messages/admin.ur.json`: corresponding Urdu translations.

Verification:

- `tests/integration/confirmed-reset-reservation.ts`: confirmed expiry, dispatch-once and release-once lifecycle checks.
- `tests/integration/database.ts`: register the new checks.
- `tests/admin-e2e/inventory-two-issues.spec.ts`: desktop/mobile geometry and compact blocked-dialog checks in English/Urdu.
- `tests/admin-e2e/inventory-clear.spec.ts`: update assertions for the compact warning and current quantity.
- `playwright.admin.config.ts`: include the focused browser scenario.
- This report.

## Tests actually executed

- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed.
- `npm.cmd run test -- --maxWorkers=2`: 263 tests passed in 30 files.
- `npm.cmd run build`: passed. Two existing backup-file tracing warnings remain; they are unrelated to this change.
- `npm.cmd run test:database -- --browser inventory-clear.spec.ts inventory-two-issues.spec.ts inventory-financials.spec.ts simple-shop.spec.ts --output .local-test-db/two-issues-browser`: passed; 110 PostgreSQL integration checks and 6 browser scenarios.

Integration checks demonstrate that a confirmed reservation survives its former pending expiry, reset stays blocked while confirmed/packed, dispatch consumes it once, and cancellation releases it once. Released or dispatched historical reservations do not block a subsequent reset review. These lifecycle writes used isolated test records only.

Browser checks cover a single warning, correct blocking reference and View Order link, Cancel, switching to the unblocked sibling variant, both confirmation stages without clearing the blocked variant, and no page errors. Measurements verify matching header/body column centers, centered action groups, no horizontal overflow, and a compact scroll-free dialog at desktop English and mobile Urdu viewports. Existing clear-stock, optional-finance and simple-shop scenarios also passed.

Read-only before/after checksums confirm that the reviewed real products, variants, images, categories, orders, order items/events, stock movements, sales, payments and owner accounts are unchanged.

## Evidence and remaining issues

Private, Git-ignored screenshots:

- `.local-test-db/two-issues-evidence/compact-blocked-reset-en.png`
- `.local-test-db/two-issues-evidence/compact-blocked-reset-ur.png`
- `.local-test-db/two-issues-evidence/inventory-optional-en.png`
- `.local-test-db/two-issues-evidence/inventory-optional-ur.png`

Screenshots use isolated fixtures, not genuine customer orders. The genuine confirmed order remains unresolved and correctly blocks reset. No stock, order, price, schema, environment, Stock In/Out, checkout or WhatsApp changes were made. No push or deployment was performed.
