# Categories navigation and product-level inventory repair

## Confirmed causes

The running customer header rendered Categories as `/en#varieties`. Clicking it navigated to the homepage anchor rather than a categories route. The footer and mobile menu shared that destination. `/en/categories` returned HTTP 404 because only `categories/[slug]/page.tsx` existed, with no categories index page. This was reproduced with Playwright against the existing application at `http://localhost:3000` before editing code; the original href, clicked URL and 404 are saved in `.local-test-db/categories-navigation-review/before.json`.

A second live-browser finding affected mobile navigation: the drawer's effect assigned `inert` directly to the server-rendered homepage while streamed content was still hydrating. React reported a hydration mismatch on `<main id="main" inert="">`. The drawer now uses native `dialog.showModal()` isolation. It preserves the existing overlay, focus trap, scroll lock, close animation and Escape behavior without mutating server-rendered inert attributes. No proxy or locale fallback redirect caused the original link destination; no middleware redirects were changed.

Inventory already queried individual `ProductVariant` records. Its presentation emphasized an aggregate by bag size above the forms and placed the product detail table farther down the page. It also lacked a stock-status filter. The repair promotes the actual product/variant table directly below the six summary cards and removes the misleading size-only block. It does not replace the inventory ledger or stock mutation services.

## Repaired behavior

- English Categories URL: `http://localhost:3000/en/categories`.
- Urdu Categories URL: `http://localhost:3000/ur/categories`.
- Header, mobile drawer and footer use the locale-aware `/categories` link. Active navigation also covers individual category routes.
- The new index uses the existing PostgreSQL catalog query to show active, unarchived categories. Database-unavailable and no-published-categories states are explicit. Static preview products are not substituted on this index.
- Individual categories show their published products. Empty categories display an honest translated message and a Categories browsing link, without redirecting Home.
- Existing configured product detail pages, quantity controls, independent 25 kg/50 kg choices, pricing, cart and order-request workflow are retained.
- The owner table is titled **Inventory by Rice Product and Bag Size** and identifies every row by product ID, variant ID and bag weight. It includes zero-stock configurations. Columns show product, bag size, physical, reserved, available, total kilograms and stock status; the existing threshold editor remains as an additional column.
- Physical bags = available + reserved. Total weight = physical bags × variant weight. No movement sums are added again to current balances.
- Product, size and stock-status filters select the current inventory scope. Status queries compare each variant's available bags to its own threshold in PostgreSQL. Summary totals use those same selected rows.
- Date ranges only filter movement/dispatch history; they never filter current balances. CSV export applies the same product/size/status scope.
- English/Urdu, RTL, existing themes, numeric alignment and mobile table scrolling are preserved.

## Actual verification

The live `localhost:3000` application passed the following sequence in English and Urdu, at desktop and mobile widths: Home → click Categories → wait three seconds → verify stable Categories URL → refresh → back → forward → browse actual categories. All four final refreshed Categories responses were HTTP 200. Console errors, non-cancelled request failures and HTTP errors were empty. Aborted navigation/prefetch requests were recorded separately in the JSON evidence, rather than treated as server failures.

The live catalog was checked read-only: **4 published categories, 0 published products, 0 orderable variants**. Its empty category pages therefore remain honest. No real products were published and no prices or stock were invented to make the test pass. Publishing genuinely configured products remains an owner configuration step for accepting real customer orders.

Configured product behavior was tested against the same application code with an isolated PostgreSQL fixture: both locales and desktop/mobile performed category → published product → 25 kg quantity 2 → 50 kg quantity 3 → cart → refresh, with exact variant IDs and totals retained. Returning to Categories from cart, native modal isolation, Escape and focus restoration are also covered. A separate existing end-to-end scenario verifies that the offline order-request workflow still submits successfully.

The inventory browser fixture adds stock separately to Adwar 25 kg, Adwar 50 kg and Kainat Kacha 25 kg; records a sale only against Adwar 25 kg; reserves some of that variant; and checks all four product/size rows, including zero-stock Kainat 50 kg. It verifies summary reconciliation, available/reserved protection, low/out status filtering, product/size filtering, unchanged current balances under an old date range, and Urdu/dark/mobile table scrolling. Fixture values exist only in generated local test databases.

Commands/results:

- `npx.cmd vitest run --maxWorkers=2`: **216 unit tests passed**, 19 files.
- `npm.cmd run build`: passed, including TypeScript compilation and both locale Categories routes.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run db:validate`: passed.
- `npm.cmd run lint`: passed.
- `npx.cmd tsx scripts/database-test-runner.ts --browser categories-navigation.spec.ts inventory-product-balances.spec.ts inventory-form.spec.ts inventory-runtime.spec.ts inventory.spec.ts master.spec.ts`: **72 PostgreSQL checks and all 6 Chromium scenarios passed** against the final application build. The Categories scenario covers four locale/viewport combinations. PostgreSQL verification includes three new product-balance/status/date-scope checks. The isolated database cluster stopped cleanly.

## Evidence

Live application evidence is retained in `.local-test-db/categories-navigation-review/`:

- `before.json` and `before-click.png`
- `live-final-urls.json` — all four locale/viewport checks, URLs, response status and browser/network results
- `live-catalog-status.json` — read-only published-record counts
- `live-en-desktop.png`, `live-en-mobile.png`, `live-ur-desktop.png`, `live-ur-mobile.png`

Final isolated-browser screenshots and the configured-product URL log are retained in `test-results/` and copied to `.local-test-db/categories-inventory-final/`. These include `inventory-product-rows-desktop.png`, `inventory-product-rows-urdu-mobile.png`, four locale/viewport Categories screenshots and `categories-final-urls.json`. The live Categories and isolated inventory screenshots were visually inspected.

## Modified files

Application:

- `src/components/store/header.tsx`
- `src/components/store/footer.tsx`
- `src/components/store/product-grid.tsx`
- `src/app/[locale]/categories/page.tsx` (new)
- `src/app/[locale]/categories/[slug]/page.tsx`
- `src/app/storefront.css` — native drawer normalization only
- `src/app/globals.css` — inventory numeric alignment only
- `src/app/admin/(protected)/inventory/page.tsx`
- `src/app/admin/inventory/export/route.ts`
- `src/lib/inventory.ts`
- `src/services/inventory.ts`
- `messages/store.en.json`
- `messages/store.ur.json`
- `messages/admin.en.json`
- `messages/admin.ur.json`

Verification/documentation:

- `tests/admin-e2e/categories-navigation.spec.ts` (new)
- `tests/admin-e2e/inventory-product-balances.spec.ts` (new)
- `tests/integration/inventory-product-balances.ts` (new)
- `tests/integration/database.ts`
- `tests/e2e/premium-redesign.spec.ts` — drawer assertion updated for native modal isolation
- `docs/CATEGORIES_AND_PRODUCT_INVENTORY_FIX.md` (this report)

No schema migration, business stock/price/payment edit, order deletion, authentication bypass, Git push or hosting deployment was performed for this task.
