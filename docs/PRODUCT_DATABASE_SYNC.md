# Product management and database synchronization

## Confirmed root cause

The storefront previously generated Toota, Kainat Kacha, Kainat Steam and Adwar preview products from a static array in `src/lib/catalog.ts` when the database URL was absent or a catalog read failed. Those records had preview IDs, no variants and disabled ordering; they were never PostgreSQL products. The existing `prisma/seed.ts` creates categories/settings only if run, not products. The admin list correctly queried PostgreSQL, which initially contained zero categories, products, variants, images and orders. One owner existed. Viewing preview cards was not evidence of imported product records.

Database reads are now authoritative. A configured empty database stays empty; errors fail closed without resurrecting demonstration products or filesystem gallery entries. No-database previews require the explicit `CATALOG_PREVIEW_MODE=true` flag, remain nontransactional and are used by preview regression tests only. This flag was not enabled in the actual local configuration.

## Completed implementation

- Added a protected, searchable/paginated product table with category, visibility and 25/50 kg filters, thumbnails, configured prices, remaining bags and links to editing, Inventory and Discounts. Hidden and archived products remain visible to the owner. Existing product/category/price/discount/stock editors are preserved.
- Added `npm.cmd run products:import` and an owner-only dashboard import action. Missing approved varieties become hidden drafts with empty descriptions and no variants, stock or prices. Existing slugs/names are matched conservatively, ambiguous matches abort without creating records, and audit metadata preserves identity after subsequent name/slug changes. Existing data and galleries are not overwritten; archived products are not republished.
- Stored initial imagery as actual `ProductImage` records. `public/images/products/` contained only its README, so the four existing rice illustrations were reused and marked illustrative. No verified packaging photographs were available or invented. Future suitable local files can be imported using the existing strict variety/weight filename parser, always conservatively marked illustrative.
- Added optional `ProductImage.packagingWeightKg` so 25/50 kg imagery can be configured before a real selling price or variant exists. Existing variant-linked images are backfilled, approved weights are constrained, and a database trigger rejects product/variant/weight mismatches. Creating a matching priced variant binds its images automatically. No other packaging sizes were added.
- Kept server-side ownership checks, single-owner authentication and existing order-price snapshots. Routine owner actions revalidate admin and both localized storefront layouts. Independent image URLs change on replacement, so immutable image caching cannot retain an old photograph at the new URL. Pending forms no longer show an earlier save's success/error message.
- Added persistent local **product-image** uploads for local development while retaining the existing S3-compatible implementation. PNG/JPEG/WebP signatures, MIME type, decoded contents, 5 MB input/output limit and pixel limit are validated; metadata is stripped and files are re-encoded to randomly named WebP files. The public image endpoint serves only matching `PRODUCT` upload records with strict filenames; it does not expose receipts or arbitrary paths. Receipts continue using the existing private S3 path.

## Verified local database result

Applied the additive `202610280002_product_images` migration successfully, then ran the approved import twice:

1. First run: four drafts created, zero conflicts.
2. Second run: zero created, four existing products preserved.

The actual database-backed owner list now returns **Adwar, Kainat Steam, Kainat Kacha and Toota**. Final counts: four categories, four hidden drafts, four illustrative image records, zero variants and zero orders. The actual customer catalog reports `connected=true`, with four categories and zero published products, correctly respecting draft visibility. No prices, quantities, supplier information or stock availability were invented. No existing orders or account records were changed. `admin:check` reports **READY** with all eight migrations applied.

## Owner procedure

Restart any already-running development server once to reload the generated Prisma client, then open <http://localhost:3000/admin/products> using the existing owner login. Do not launch another `next dev` alongside the current one.

1. Open each imported draft and enter its approved descriptions/category.
2. Upload real photographs using the shared/25 kg Bag/50 kg Bag selector. Clear the illustrative checkbox only for real product photography; known bundled illustrations remain labeled illustrative on the storefront.
3. Enter actual prices/SKUs for the 25 kg and 50 kg variants; use Inventory to record actual bag arrivals.
4. Enable the intended variants/product when ready. A hidden/archived product stays off the customer website; no deploy or source edit is needed for routine changes.

The import can be rerun safely from the Products page or using `npm.cmd run products:import`. It is not a public registration/invitation flow and cannot create an owner. Existing products with ambiguous identities require owner review rather than automatic duplication or overwriting.

## Persistent image storage

In `next dev`, if no S3 access key/explicit driver is configured, product images persist below the ignored `uploads/products/` directory, outside `.next` and `public`. The files survive process restarts/builds; retain/back up this directory with the database. Paths cannot escape it, symlink directories are rejected, filenames are generated UUIDs, and writes never overwrite existing files. Test uploads use separate ignored fixture subdirectories and never create real business image records.

Production defaults to the existing S3-compatible storage. Configure actual private S3 credentials, separate public/private buckets and the approved HTTPS image host/base URL before a hosted deployment; those external resources remain unconfigured and were not invented or live-tested. Explicit `IMAGE_STORAGE_DRIVER=local` is supported for a self-hosted server with a persistent shared filesystem; do not use ephemeral/serverless disk as durable storage. No production infrastructure was modified or deployed. No secret values were printed or committed, and the real `.env` was preserved.

## Modified files

| Area | Files |
| --- | --- |
| Approved identities/import | `src/lib/approved-products.ts`, `src/services/product-import.ts`, `scripts/import-products.ts`, `package.json` |
| Catalog authority and local asset discovery | `src/lib/catalog.ts`, `src/lib/local-product-images.ts`, `src/lib/product-image-files.ts` |
| Product search/filtering | `src/lib/product-management.ts`, `src/services/product-management.ts`, `src/app/admin/(protected)/products/page.tsx` |
| Product editing and synchronization | `src/app/admin/(protected)/products/[id]/page.tsx`, `src/components/admin/product-form.tsx`, `src/components/admin/form.tsx`, `src/app/admin/actions.ts`, `src/services/catalog-admin.ts`, `src/lib/action-state.ts` |
| Image storage/read route | `src/lib/image-storage.ts`, `src/lib/local-image-storage.ts`, `src/app/api/product-images/[filename]/route.ts` |
| Data integrity/readiness | `prisma/schema.prisma`, `prisma/migrations/202610280002_product_images/migration.sql`, `src/services/admin-readiness.ts` |
| Localization/styles/configuration guidance | `messages/admin.en.json`, `messages/admin.ur.json`, `src/app/globals.css`, `.env.example` |
| Unit verification | `tests/unit/catalog-source.test.ts`, `tests/unit/product-management.test.ts`, `tests/unit/uploads.test.ts`, `tests/unit/admin-authorization.test.ts` |
| Integration/browser verification | `tests/integration/product-management.ts`, `tests/integration/database.ts`, `tests/integration/inventory-migration.ts`, `tests/admin-e2e/catalog.spec.ts`, `tests/admin-e2e/workflow.spec.ts`, `scripts/database-test-runner.ts` |
| Report | `docs/PRODUCT_DATABASE_SYNC.md` |

## Test results

- Lint, production build and TypeScript passed. The final build has no whole-project filesystem tracing warning; local reads are scoped to `uploads/products`.
- 181 unit tests passed across 17 files, covering database-vs-preview source behavior, product filters, upload signatures/MIME/size/decoding, durable local file writes without overwrite, path boundaries, and owner authorization before mutation/storage access.
- 47 real PostgreSQL integration checks passed, plus a separate legacy-data migration fixture including preservation/backfill of variant-linked images. Includes import idempotency after full renaming, custom-slug preservation, conflict handling, non-owner rejection, filters, archiving, category changes and immutable historical names/prices/totals, with all prior stock/payment checks retained.
- Seven authenticated production-browser scenarios passed. The catalog scenario creates a product, configures both bag prices/stocks, uploads both bag images, replaces a photograph and retrieves the decoded WebP anonymously, changes name/category/description/price and verifies live storefront/card changes, archives it and verifies it disappears publicly while remaining editable, then checks Urdu/RTL/dark mode and 390/768/1440 px layouts. Owner authorization, MFA, logout, inventory, discounts, checkout and payment regressions also passed.
- Eighteen public desktop/mobile preview regression tests passed with an explicitly isolated no-database preview environment. No actual business records were used or modified by that suite.
- The mobile Urdu/dark product-list screenshot was visually inspected. No push, deployment, destructive migration, database reset, order deletion or real-owner credential change was performed.

No local implementation blocker remains. Owner-supplied real prices, stock, photographs and publishing decisions are intentionally still required. Live external S3 deployment configuration is outside this local task.
