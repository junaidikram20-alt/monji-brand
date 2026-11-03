# Simplified Monji Brand shop

The primary owner workspace now concentrates on Products, Inventory and Orders. The existing architecture, authentication, MFA, inventory ledger, reservations, price snapshots and historical financial records remain in place. Older configuration and historical tools are under More options; finance summaries and threshold editors are removed from the primary screens.

## Everyday workflows

**Inventory:** `/admin/inventory` shows Rice Product, Bag Size, Remaining Bags and Stock Status. Remaining bags means safely available bags; order reservations remain protected internally. Two independent forms have exactly Product → Bag Size → Quantity → Submit. Add Stock credits only the resolved variant. Record Sale debits only that variant, without requiring financial or remaining-balance entry. Quantity validation, transactional updates, retry keys and audit movements remain server-side. The selected product and size stay selected after success; the quantity clears, the message identifies bags added/sold, and the table shows the updated balance. Old success messages do not claim a stale balance after another operation.

**Products:** `/admin/products` shows a small image, one rice name, both bag prices, publication status and Edit Product. Add New Product opens one form for name, short description, photo and two positive prices. Save & Publish creates the product, both stable zero-stock variants, a matching/new active category and the image association in one database transaction. A missing/invalid upload cannot produce a published partial product. Uploaded bytes use the existing validated persistent image storage. An optional language/category disclosure preserves bilingual editing without requiring duplicate everyday fields. Switching the editor language reloads the correct localized values.

Existing products use the same editor. A replacement photo applies to both bag sizes; older image records are archived and their files retained for historical order snapshots. Price edits never rewrite saved orders. Archive removes the product from public browsing while retaining products, variants, reservations, images and orders, and displays an explicit Archived confirmation.

**Customer ordering:** a configured product's Order Now button carries the exact bag variant and quantity into `/en/checkout` or `/ur/checkout`. The form asks for name, phone, city, full address, rice, bag size and quantity, then shows the server-revalidated amount and Confirm Order Request. The original cart remains usable through the same request form. There is no online payment collection or payment claim form on an offline request receipt.

Offline requests can work without a StoreSettings row, delivery fee or predefined city list. With no city list the customer enters a city. An unknown delivery cost is explicitly marked as arranged with the owner; the amount shown is the **rice total**, not a claim of free delivery or a final delivered invoice. `Order.deliveryPending` records this distinction. No StoreSettings row or invented delivery price is inserted. A configured fee is still used, a configured city list is still respected, and an explicit pause on accepting requests is honored. Legacy bank/wallet orders retain their existing configuration/payment checks.

Requests reserve stock once. The owner can confirm or reject from the order detail page without entering technical reasons. Confirming an offline request does not require an online payment and does not deduct stock again. Rejection releases its reservation once. Existing fulfillment transitions and dispatch ledger protections remain in place. Historical amounts, payment method and the delivery-pending marker are immutable.

**Categories:** the existing stable `/en/categories` and `/ur/categories` routes are retained and re-tested. New products appear only after the owner's explicit publication. Their actual active category is used. Empty categories remain visible with an honest empty state; there is no Home fallback redirect.

## Verification

- `npm.cmd run test -- --maxWorkers=2`: **217 unit tests passed** across 19 files.
- PostgreSQL verification: **76 integration checks passed**, plus the additive inventory migration suite and the separate development-reset/offline-without-settings suite. The reset suite verifies environment and target gates, wrong confirmation, nonowner calls, changed proof, active orders/reservations, unchanged history/prices, and idempotent zero reconciliations.
- The current `npm.cmd run test:owner` acceptance suite targets the simplified shop, Categories and the preserved security regressions. Prior multi-screen editor/threshold/finance UI specs remain as historical source; they are superseded rather than asserted against controls deliberately removed by this request. The login/session/MFA/rate-limit/registration/access/logout browser checks were retained in `zz-security.spec.ts`.
- `npm.cmd run test:owner`: **all 5 browser scenarios passed** against the final simplified workflows, including the 200-bag Urdu/mobile request with pending delivery. This command also passed the production build, all 76 PostgreSQL checks and the separate reset/offline-without-settings and inventory-migration suites. The isolated cluster stopped cleanly.
- `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run db:validate`: passed. The final packaging build excludes private local backup/test artifacts; see `next.config.ts`. All 39 production trace manifests were inspected: none includes `.local-test-db`. The successful build still emits a nonblocking Turbopack tracing warning about the development backup directory pattern.
- Both local migrations were applied. `npm.cmd run admin:check` reports **READY**, with exactly one credentialed owner. Read-only checksums verified that existing products, prices, inventory, images, accounts, orders, payments and audit rows were not changed by this work.

Browser evidence is retained in `.local-test-db/simple-shop-final/`: `simple-inventory-desktop.png`, `simple-inventory-urdu-mobile.png`, `simple-order-request.png`, `simple-order-urdu-mobile.png` and `last-run.json`. Screenshots were visually inspected.

The simple-shop browser scenario uses isolated data and performs the exact stock acceptance case: 25 kg receives 300 then sells 200, leaving 100; 50 kg receives 800 then sells 400, leaving 400; every other product remains unchanged. It publishes a product through the real photo uploader, orders it through Categories and Order Now, confirms one request, rejects another, edits names/photos/prices, checks immutable original prices/photos, verifies Urdu/mobile and archives the temporary product safely. It also submits a 200-bag Urdu/mobile request without a configured delivery price or city list and checks the explicit pending-delivery snapshot.

All fixture records and test prices belong to isolated local PostgreSQL clusters. Genuine local business stock has **not** been reset. The separately requested real zero-stock operation awaits explicit confirmation; see `docs/INVENTORY_RESET_REVIEW.md`.

## Changed files

Primary owner pages/components:

- `src/app/admin/(protected)/page.tsx`
- `src/app/admin/(protected)/layout.tsx`
- `src/components/admin/navigation.tsx`
- `src/app/admin/(protected)/inventory/page.tsx`
- `src/components/admin/simple-stock-form.tsx` (new)
- `src/app/admin/(protected)/products/page.tsx`
- `src/app/admin/(protected)/products/new/page.tsx`
- `src/app/admin/(protected)/products/[id]/page.tsx`
- `src/components/admin/simple-product-editor.tsx` (new)
- `src/app/admin/(protected)/orders/[id]/page.tsx`
- `src/app/admin/simple-actions.ts` (new)

Ordering, validation and database services:

- `src/components/store/product-detail.tsx`
- `src/components/store/checkout-form.tsx`
- `src/components/store/cart-view.tsx`
- `src/app/[locale]/checkout/page.tsx`
- `src/app/[locale]/order/[reference]/page.tsx`
- `src/lib/simple-product.ts` (new)
- `src/services/simple-product.ts` (new)
- `src/lib/cart-totals.ts`
- `src/lib/store-types.ts`
- `src/lib/catalog.ts`
- `src/lib/action-state.ts`
- `src/services/orders.ts`
- `src/services/order-management.ts`
- `src/services/admin-readiness.ts`
- `prisma/schema.prisma`
- `prisma/migrations/202610300001_simple_offline_confirmation/migration.sql` (new)
- `prisma/migrations/202610300002_offline_delivery_pending/migration.sql` (new)

Reset preparation/protection and configuration:

- `scripts/prepare-inventory-reset.ts` (new)
- `src/services/inventory-reset.ts` (new)
- `src/app/admin/reset-actions.ts` (new)
- `src/app/admin/(protected)/inventory/reset/page.tsx` (new)
- `.env.example` (disabled reset examples only; private `.env` unchanged)
- `package.json` (`inventory:prepare-reset` script)
- `next.config.ts` (exclude private local backup/test files from application packaging)

Presentation, tests and documentation:

- `messages/admin.en.json`, `messages/admin.ur.json`
- `messages/store.en.json`, `messages/store.ur.json`
- `src/app/globals.css` (compact tables, editor and request-form styles)
- `scripts/database-test-runner.ts` (separate reset fixture database)
- `playwright.admin.config.ts` (current acceptance suite)
- `tests/unit/product-selection.test.tsx`
- `tests/integration/master-workflow.ts`
- `tests/integration/database.ts`
- `tests/integration/simple-product.ts` (new)
- `tests/integration/simple-reset.ts` (new)
- `tests/admin-e2e/simple-shop.spec.ts` (new)
- `tests/admin-e2e/zz-security.spec.ts` (retained security cases)
- `docs/SIMPLE_SHOP_IMPLEMENTATION.md` (this report)
- `docs/INVENTORY_RESET_REVIEW.md` (backup and confirmation review)

No application rebuild from scratch, stack/dependency upgrade, Git push or hosting deployment was performed.
