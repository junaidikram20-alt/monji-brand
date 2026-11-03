# Integrated product, inventory and order-request verification

Verified locally on 29 October 2026. The existing Next.js/React/TypeScript/Prisma/PostgreSQL/Better Auth stack is preserved. No GitHub push, deployment, database reset, or deletion of business records was performed.

## Confirmed causes

1. The four imported parent products existed, but had **no ProductVariant rows**. The previous required-price model prevented initializing bag configurations before genuine prices were known. Inventory selectors already queried all variants; there were no rows to select.
2. Customer quantity validation and cart operations retained a hardcoded 999 ceiling and legacy purchase limits. These contradicted ordering up to genuine available stock.
3. The editor separated gallery and variant configuration. Image primary handling and the database's `single_primary_image_per_product` index also treated the whole product as one gallery. A real browser upload of a primary image for the second bag exposed that constraint failure.
4. Checkout required configured manual payment accounts. It could not accept an offline order request with payment arranged afterward.
5. Orders did not snapshot the selected photo. Financial total columns also needed sufficient precision for larger inventory-backed quantities.

## Implementation

- Every product creation/import initializes exactly the supported 25 kg and 50 kg configurations idempotently. Existing variant IDs, prices, stock, reservations and movements are preserved. Unconfigured prices are NULL, rather than fabricated zero prices.
- General product details appear above two equal bag cards. Each card has independent photos, preview, upload, replacement, removal, primary selection, gallery ordering, price, activation, physical/reserved/available stock, stock status and an Inventory link. The optional shared gallery remains separate. URL configuration is optional for product creation.
- Primary-image uniqueness is enforced separately for each bag and the shared gallery. Removal archives image metadata; uploaded files remain available for historical references. Order items snapshot their selected image.
- JPEG/PNG/WebP uploads verify content and MIME, decode with a pixel limit, strip metadata, convert to WebP and receive unique filenames. Owner authorization remains server-side. `IMAGE_UPLOAD_MAX_BYTES` configures the upload limit (default 5 MiB; permitted range 1 KiB–20 MiB), including the server-action request allowance.
- Inventory continues to include draft, inactive, unpriced and zero-stock variants. Existing atomic receipts, documented losses, append-only history, alerts, reservation release and dispatch accounting are retained.
- Quantities accept safe positive whole numbers and are bounded by actual available stock. The old purchase-limit column is retained for compatibility but does not constrain ordering. No 999-bag policy remains. Direct entry, plus/minus, size changes, weight and precise discounted totals update immediately. Shortages show the available count and a contact link for a separate inquiry.
- Cart entries retain real product/variant IDs, quantity and the chosen photo. The two sizes remain separate lines. Cart and checkout recalculate current database-backed prices; saved order prices remain immutable snapshots.
- Checkout submits an `ARRANGED` order request without a payment account or online collection. The server independently validates prices, discounts, delivery, stock and image ownership; creates a pending order; reserves stock; and notifies the owner. Independent manual payment verification and explicit final owner confirmation remain separate.
- English/Urdu, RTL and theme behavior are preserved. Admin saves invalidate storefront layouts; normal business changes require no deployment.

## Database changes and actual local results

Applied with `npm.cmd run db:deploy`, after isolated tests passed:

- `202610280003_arranged_method`: adds the offline arrangement method separately, respecting PostgreSQL enum transaction rules.
- `202610280004_complete_bag_variants`: permits unconfigured prices, removes the legacy purchase-limit constraint, creates only missing bag configurations, binds packaging images, adds image archival/order-image snapshot fields, replaces product-wide primary-image uniqueness with per-gallery uniqueness, and widens financial aggregate amounts to Decimal(32,2).

Read-only checks against the owner's existing local database confirmed:

| Record / balance | Before | After |
| --- | ---: | ---: |
| Parent products | 4 | 4 |
| Packaging variants | 0 | 8 |
| Physical bags | 0 | 0 |
| Reserved bags | 0 | 0 |
| Stock movements | 0 | 0 |
| Orders | 0 | 0 |
| Credentialed owners | 1 | 1 |

Toota, Kainat Kacha, Kainat Steam and Adwar each have one 25 kg and one 50 kg variant. All eight prices remain unconfigured; parent products remain hidden drafts; ordering remains disabled. The real inventory report service successfully returned all eight rows with empty movement history. No test prices, discounts, stock or customer orders were inserted into the owner's database. Existing environment credentials and the database's existing name were preserved.

`npm.cmd run admin:check` returned **READY**, verifying PostgreSQL, all ten required migrations, authentication tables and exactly one credentialed owner.

## Test results

| Check | Final result |
| --- | --- |
| `npx.cmd vitest run --maxWorkers=2` | 191 tests passed across 18 files |
| Isolated PostgreSQL workflow checks | 55 passed |
| Legacy migration preservation fixture | Passed |
| `npx.cmd tsx scripts/database-test-runner.ts --browser` | 9 owner Chromium browser scenarios passed |
| Public storefront suites, explicit no-database preview fixtures, desktop/mobile | 18 browser tests passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd run db:validate` | Passed |
| `npm.cmd run build` | Passed |
| Local migration deployment and `admin:check` | Passed / READY |

The owner browser suite performs actual file-picker uploads, previews, replacements and removals for both bags; checks the other bag and shared gallery remain intact; verifies archived metadata remains; reloads saved images and checks decoded image dimensions; exercises primary selection/reordering; records stock while prices are unset; edits prices; checks storefront synchronization; tests quantities 1, 2, 3, 5, 10, 25, 50, 100 and 1000; checks exact shortages; persists separate cart sizes; and submits a large offline request with payment accounts disabled. It verifies dashboard notifications and pending orders without payment entries.

Other tests cover stock-out/reservations/concurrent overselling, scheduled and variant-specific discounts, immutable financial/photo history, unauthorized mutations, wrong passwords, registration blocking, expired/revoked sessions, database role changes, MFA and recovery-code replay, logout, English/Urdu and light/dark layouts. Mobile/desktop overflow checks and captured layouts were reviewed.

Earlier runs found the product-wide primary-image constraint and outdated browser selectors; these were fixed and the complete owner suite rerun successfully. A concurrent unit run timed out during resource contention; the separate final unit run passed all 191 tests. No failed tests remain in the final runs. PostgreSQL adapter output includes a non-failing `pg` query-concurrency deprecation warning; no dependency upgrade was made.

Production test servers and embedded PostgreSQL clusters were stopped by their runners. Fixtures were isolated from the real business database. The existing development server's stale PostCSS worker also required a scoped restart on port 3000; no application CSS workaround was added.

After that restart, live local HTTP checks returned 200 for `/admin/login` and `/en/shop`, and 307 redirects to `/admin/login` for anonymous `/admin/inventory` and `/admin/products` requests. The development server was left running at `http://localhost:3000`.

## Changed files

Database:

- `prisma/schema.prisma`
- `prisma/migrations/202610280003_arranged_method/migration.sql`
- `prisma/migrations/202610280004_complete_bag_variants/migration.sql`

Services:

- `src/services/product-variants.ts` (new)
- `src/services/catalog-admin.ts`
- `src/services/product-import.ts`
- `src/services/product-management.ts`
- `src/services/admin-readiness.ts`
- `src/services/orders.ts`
- `src/services/payments.ts`

Validation, pricing, cart and storage:

- `src/lib/admin-validation.ts`
- `src/lib/validation.ts`
- `src/lib/pricing.ts`
- `src/lib/money.ts`
- `src/lib/cart.ts`
- `src/lib/cart-totals.ts`
- `src/lib/store-types.ts`
- `src/lib/catalog.ts`
- `src/lib/workflow.ts`
- `src/lib/image-upload-policy.ts` (new)
- `src/lib/image-storage.ts`
- `src/lib/local-image-storage.ts`
- `next.config.ts`
- `.env.example` (technical upload-limit guidance only; actual `.env` unchanged)

Editor and storefront:

- `src/app/admin/actions.ts`
- `src/app/admin/(protected)/products/[id]/page.tsx`
- `src/app/admin/(protected)/products/page.tsx`
- `src/components/admin/bag-images.tsx` (new)
- `src/components/admin/product-form.tsx`
- `src/components/store/product-detail.tsx`
- `src/components/store/quantity.tsx`
- `src/components/store/cart-view.tsx`
- `src/components/store/checkout-form.tsx`
- `src/components/store/product-grid.tsx`
- `src/app/[locale]/shop/page.tsx`
- `src/app/globals.css` (bag-card/image/quantity styles)
- `messages/admin.en.json`, `messages/admin.ur.json`
- `messages/store.en.json`, `messages/store.ur.json`

Regression coverage:

- `tests/unit/commerce.test.ts`
- `tests/unit/pricing.test.ts`
- `tests/unit/product-selection.test.tsx`
- `tests/unit/admin-authorization.test.ts`
- `tests/integration/database.ts`
- `tests/integration/inventory-migration.ts`
- `tests/integration/product-management.ts`
- `tests/integration/master-workflow.ts` (new)
- `tests/admin-e2e/catalog.spec.ts`
- `tests/admin-e2e/workflow.spec.ts`
- `tests/admin-e2e/master.spec.ts` (new)
- This verification report. Prisma generated files were regenerated from the schema.

The inventory module was reused; its selectors did not require a rebuild. Git currently treats the project files as untracked, so this manifest documents the task's edited files rather than claiming a clean baseline diff.

## Required owner configuration and verification routes

1. Open `http://localhost:3000/admin/login` and sign in privately using the existing owner credentials.
2. Open `http://localhost:3000/admin/products`; edit each existing product. Supply genuine photos, independent selling prices and activation settings for both bags. Existing illustrative images remain identified as illustrative.
3. Open `http://localhost:3000/admin/inventory`; record genuine stock receipts separately for each bag, with their actual dates and supporting notes. No initial stock has been assumed.
4. Use `http://localhost:3000/admin/discounts` only for real approved discounts. No discounts were invented in the business database.
5. Configure actual delivery charges/regions and enable ordering at `http://localhost:3000/admin/settings`. Publish the parent product and retain active categories when ready.
6. Verify `http://localhost:3000/en/shop`, the corresponding `/en/products/<slug>` page, `/en/cart` and `/en/checkout`. Urdu equivalents begin `/ur/`.
7. Review requests at `http://localhost:3000/admin/orders` and notifications at `http://localhost:3000/admin/notifications`. Contact the customer to arrange delivery/payment; independently verify received funds and explicitly confirm the order.

Local owner login with real private credentials was not automated. Authenticated workflows were verified with isolated test owners; the actual existing owner passed the database readiness checks.

Production image storage remains a deployment requirement: S3 credentials/buckets/public URL are not configured locally. Development uses persistent local product uploads. A production host needs configured S3-compatible storage, or an explicitly configured local driver on a persistent backed-up volume. Private receipt uploads retain their existing separate private-storage requirements. Production infrastructure and external storage were not deployed or live-tested. No business configuration was fabricated to make draft products orderable.
