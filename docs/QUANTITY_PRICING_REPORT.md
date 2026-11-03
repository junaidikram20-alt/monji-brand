# Quantity, prices and discounts

## Root cause and correction

`src/components/store/quantity.tsx` used the persisted numeric value as the input's only editing state. Clearing the input produced an empty string, converted to zero, and was rejected immediately. The input restored the previous number before the customer could type its replacement; typing a digit could then append to that number and exceed stock. The selector now permits an empty draft while editing, accepts valid whole numbers immediately, and restores the last valid number on blur. Invalid values never enter cart state.

`src/components/store/product-detail.tsx` also explicitly called `setQuantity(1)` whenever packaging changed. The new behavior preserves quantity if valid and clamps it only when the target packaging has less stock or a lower purchase limit. Gallery selection still resets to the matching packaging image. Cart changes apply to the selected variant and include the combined existing quantity when adding or merging lines.

## Pricing and discount rules

- Independent 25 kg and 50 kg prices already existed in PostgreSQL and the owner product editor. These remain the source of truth; no business prices were seeded or invented.
- Each variant has an optional per-order purchase limit. The effective maximum is the minimum of stock, this limit and the existing 999-bag safety limit. These checks apply to product selection, cart edits/merges and server checkout.
- The owner Discounts section creates and edits bilingual product discounts, optional packaging eligibility, percentage/fixed values, enable/disable state and optional UTC dates. Packaging options are restricted to the selected product, with the same relationship enforced on the server and in PostgreSQL.
- Discounts never stack. The greatest applicable saving wins; equal savings use a stable ID tie-break. Fixed reductions apply **per bag**. Percentage reductions apply to the original line subtotal and round half up once to the nearest paisa. Savings cannot exceed that subtotal. Start time is inclusive, end time exclusive; blank dates are unrestricted.
- Subtotal is original unit price multiplied by bags. Final line total is subtotal minus the applied discount. Order total is the sum of discounted line totals plus configured delivery. The same BigInt minor-unit calculation serves storefront and checkout; server checkout reads current database prices/rules inside its transaction and rejects stale accepted totals before deducting stock.
- Product cards/details, cart and checkout show applicable original price, savings and final price. Customer receipts and owner order views read saved snapshots. Orders preserve original unit prices, applied discount identity/name/type/value, discount amounts and final line/order totals. Database constraints and immutable-history triggers protect these amounts from later catalog/discount edits.
- Migration `202610270005_pricing_discounts` is additive and transactional. Existing purchases receive zero discount by default without rewriting their historical financial values. No real discounts are created by the migration.

## Modified files

Database:

- `prisma/schema.prisma`
- `prisma/migrations/202610270005_pricing_discounts/migration.sql` (new)

Shared data, validation and calculation:

- `src/lib/pricing.ts` (new)
- `src/lib/store-types.ts`
- `src/lib/catalog.ts`
- `src/lib/admin-validation.ts`
- `src/lib/cart.ts`
- `src/lib/cart-totals.ts`
- `src/services/discounts.ts` (new)
- `src/services/catalog-admin.ts`
- `src/services/orders.ts`

Owner controls and saved order display:

- `src/app/admin/actions.ts`
- `src/app/admin/(protected)/layout.tsx`
- `src/app/admin/(protected)/discounts/page.tsx` (new)
- `src/components/admin/discount-targets.tsx` (new)
- `src/app/admin/(protected)/products/[id]/page.tsx`
- `src/app/admin/(protected)/orders/[id]/page.tsx`

Storefront purchasing controls and prices:

- `src/components/store/quantity.tsx`
- `src/components/store/product-detail.tsx`
- `src/components/store/product-grid.tsx`
- `src/components/store/price.tsx` (new)
- `src/components/store/cart-view.tsx`
- `src/components/store/checkout-form.tsx`
- `src/app/[locale]/order/[reference]/page.tsx`

Translations, verification and this report:

- `messages/store.en.json`
- `messages/store.ur.json`
- `messages/admin.en.json`
- `messages/admin.ur.json`
- `tests/unit/product-selection.test.tsx`
- `tests/unit/pricing.test.ts` (new)
- `tests/unit/admin-authorization.test.ts`
- `tests/integration/database.ts`
- `tests/admin-e2e/workflow.spec.ts`
- `docs/QUANTITY_PRICING_REPORT.md` (new)

## Environment boundary

All configured prices, discounts, accounts and orders used in verification are visibly test-only fixtures in isolated loopback PostgreSQL clusters. The real database still needs the reviewed migration applied through the existing authorized setup process. No production database, real business prices, Git remote, DNS or deployment is changed. Existing live provider/environment configuration requirements remain unchanged.

## Verification

- `npm test`: 102 unit/component checks passed, including direct entry after clearing, 2/3/4/5/12 bags, variant preservation/clamping, cart line isolation, invalid quantities, per-variant limits, percentage rounding, fixed reductions, dates, eligibility, non-stacking, caps and unauthorized discount mutations.
- `npm run test:database`: all six migrations applied to an isolated PostgreSQL database; all 26 integration checks passed. Added coverage includes server-only prices/discounts despite forged input, stale totals, purchase limits, zero stock, independent packaging prices, immutable order/discount snapshots, invalid rules and successful payment confirmation against a discounted saved total.
- Isolated owner/customer browser suite: all five scenarios passed. The added scenario edits both packaging prices and creates an eligible dated discount in the real dashboard, then checks desktop/mobile direct-entry and plus/minus quantity changes, packaging/image selection, cart and checkout totals, Urdu/RTL and dark mode. Existing owner security and payment flows also passed.
- Schema validation, TypeScript checks, lint and production build passed.

- `npx playwright test`: all 18 existing desktop/mobile storefront scenarios passed on the final production build, preserving bilingual navigation, themes, accessibility, cart persistence and unavailable-product behavior.

No functional test failures remain. The only outstanding activation step for this change is applying the reviewed new migration to the intended real database before using these controls. Enter any real prices or discounts through the owner dashboard; test values are not business configuration. Nothing was pushed or deployed.
