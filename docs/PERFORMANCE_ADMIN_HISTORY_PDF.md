# Performance, content management, inventory history and PDF delivery

Implemented in the existing Monji Brand application. No deployment or GitHub push was performed. The real inventory, orders, sales, payments, products and credential records reviewed by the before/after checksum are unchanged. All mutating browser/integration tests used isolated local PostgreSQL fixtures and local test object storage.

## Confirmed bottlenecks and changes

- CMS initialization repeatedly inspected existing image files, ran Sharp metadata reads and attempted imports on revisits. It now collects known media URLs once and inspects/imports only missing entries.
- CMS image pickers rendered repeated full media grids. Only the selected editor tab and opened chooser are mounted now. Thumbnail grids are lazy, searchable, purpose-filtered and limited to 48 visible entries at a time.
- Uploaded media now supports bounded 160/320/640-pixel WebP thumbnails through the existing media route. Original stored files and canonical references are preserved.
- Inventory history previously calculated a running balance over the whole matching ledger before pagination. It now selects 31 visible entries first, using indexed timestamp/ID ordering, then calculates their balances from the retained ledger. Added global and per-variant timestamp/ID indexes. Archived entries still contribute to balance calculations.
- Independent storefront content/catalog database reads now start together. Repeated admin context work is memoized within one server request. Price, stock and private owner data are not cached across requests.
- Existing public slider timing/animation code was preserved; the browser regression exercised autoplay, pause, keyboard, swipe, reduced motion, image fitting and zero/one/multiple slides.

## Actual before/after measurements

Production-build Chromium measurements on this Windows machine, using the same isolated fixture with 10,000 stock movements. Each reload value is the median of three `page.goto(..., {waitUntil: 'networkidle'})` samples. The 500 ms network-idle settling interval is included. Samples share a browser cache and run locally; they are observational measurements, not a production SLA or a statistically controlled benchmark.

| Page | Before median | After median | Change |
| --- | ---: | ---: | ---: |
| `/en` | 1,166 ms | 1,113 ms | 4.5% lower |
| `/en/categories` | 1,291 ms | 1,164 ms | 9.8% lower |
| `/admin/inventory` | 1,259 ms | 1,097 ms | 12.9% lower |
| `/admin/website-content` | 2,568 ms | 1,122 ms | 56.3% lower |

CMS rendered image elements decreased from **97 to 9**; DOM elements decreased from **1,047 to 705**. The single Categories-link click sample was 377 ms before and 381 ms after, effectively unchanged. Cached image-transfer measurements were zero for most samples, so these runs do not establish cold-load bandwidth savings.

Raw results: [before](../.local-test-db/performance/before.json), [after](../.local-test-db/performance/after.json). Artifacts are ignored local QA files.

## Content Manager improvements

- Five primary tabs: Homepage, Slider, About Us, Contact and Media Library. Existing remaining website copy is accessible through a secondary Homepage control.
- Compact image cards with accessible overlay Replace/Remove icons. Replace opens the native file chooser. Choosing existing media remains a secondary action; slider selection defaults to banner images rather than portraits.
- Slider cards retain Add Slide, bilingual headings/descriptions, CTA editing, preview and removal. Drag/drop and Move Up/Down reorder the same saved slide list.
- Optional controls and currently published previews are collapsed. Desktop, tablet and mobile layouts preserve the existing theme, including Urdu RTL and dark mode.
- Save Draft, Preview Draft and Publish Changes share a compact toolbar. Unsaved changes and leave warnings are based on the server-confirmed saved draft. Homepage and Slider explicitly disclose that they share one draft.
- Media Library supports search, purpose filters, previews, direct upload and replacement as a new copy. Shared references are not silently rewritten. Existing dependency checks protect files referenced by draft/published/previous content.
- Upload operations now have owner-bound idempotency fingerprints. A browser test saved an upload while dropping its response, retried the same operation, and verified that only one media record existed. Pending states have deadlines and recoverable error messages.

## Reset History

A small button inside the existing View History section archives ordinary history visibility; it does **not** reset inventory.

1. The server verifies the owner, reviews the selected product scope (or all products), counts visible records and issues a five-minute signed stage-one proof.
2. Continue revalidates that snapshot and issues a stage-two proof.
3. Final confirmation requires exact `RESET HISTORY`. One serializable transaction verifies owner/proof/snapshot, records immutable archive membership and an owner-attributed reset event, and writes the audit log.

New records require a fresh review if they arrive before confirmation. Duplicate successful requests return the prior result and cannot hide later entries. New and backdated movements remain visible afterward. Cancelling either step changes nothing. The operation is bounded to 100,000 records and uses existing inventory transaction time limits.

StockMovement, product, balance, order, reservation and financial records remain intact. PostgreSQL triggers prevent updates/deletions of reset events and archive memberships. The current view shows its normal empty state after archival, while retained-ledger exports still include the original transactions.

## PDF reports

PDF is the primary report action on Products, Inventory, Orders and Manual Sales. The supported selectors provide products, current inventory, stock history, Stock In, Stock Out, adjustments, orders, manual sales, purchases, customer balances and recorded supplier balances. Existing inventory CSV remains available for the full retained ledger. Operational database backups are unchanged; PDFs are not backups.

- Owner authorization is checked before queries and rendering. Reports use fresh database queries, selected filters and exact Decimal currency arithmetic; responses are private/no-store.
- A4 landscape tables include Monji Brand, report title, generation time, scope/date filters, column headers, totals when supported, repeated headers and page numbers. Long tokens wrap inside cells. Empty reports have an explicit message.
- English and Urdu glyphs are supported with the bundled, licensed Amiri font. The renderer is server-only and externalized from the Next bundle; font files are included in output tracing. Some supporting report annotations remain English.
- Practical limit: 1,000 output rows per PDF, with an explicit narrower-filter error rather than truncation. One PDF generation is admitted per application process at a time; concurrent requests receive retry guidance. Database reads have a 10-second statement limit and browser downloads a 60-second timeout. This is not a distributed report queue.
- Private phone numbers, complete delivery addresses, credentials and database IDs are omitted from standard report rows. Customer-balance reports include names where needed to identify balances.
- Inventory is a **current balance** report; date filters do not rewrite stock. Orders export saved order values, not cash received. Sales row payments/balances are to date, while cash summaries use payment dates in the requested period.
- Purchase amounts remain `Not recorded` when omitted. Supplier reports describe **recorded receipt-time balances**: the current schema does not track later supplier settlements, so this export is not a live supplier accounts-payable ledger. No accounting subsystem was invented.

PDF generation uses [React PDF](https://github.com/diegomura/react-pdf). The embedded font and license are from the [official Amiri distribution in Google Fonts](https://github.com/google/fonts/tree/main/ofl/amiri).

## Tests actually executed

| Check | Result |
| --- | --- |
| `npm.cmd run lint` | Passed; changed CMS components and final browser spec also passed targeted ESLint after follow-up fixes. |
| `npx.cmd tsc --noEmit` | Passed, including final verification. |
| `npm.cmd run build` | Passed: Prisma generation and Next production build. |
| `npm.cmd run db:validate` | Passed. |
| `npm.cmd run test` | 272 tests in 32 files passed. |
| `npx.cmd vitest run tests/unit/report-pdf.test.ts` | Passed after final PDF wrapping adjustment; actual English/Urdu PDFs parsed for glyphs, margins and page numbering. |
| `npm.cmd run test:database` through guarded browser runner | 123 PostgreSQL integration checks passed, including six history-reset and four report checks. |
| Existing plus new Chromium regression scenarios | All 19 distinct scenarios passed across the broad run and targeted reruns described below. |
| Matched before/after production navigation test | Passed, with actual figures above. |
| `npm.cmd run admin:check` | READY: PostgreSQL, required migrations, authentication schema and one credentialed owner verified. |
| Read-only before/after business checksum | Passed for reviewed product/variant/image/category, order/item/status-event, movement, manual-sale/item/payment, payment-entry and user/account tables. |

Browser coverage: history confirmation/cancellation/exact text/archive/new records; actual PDF button downloads, database filters, Urdu, empty reports, privacy, anonymous rejection and 1,001-row refusal; CMS overlay geometry, native file picker, JPG/PNG/WebP upload, lost-response retry, selection/removal/shared-reference protection, five tabs, drag/drop and keyboard alternatives, unsaved warnings, Save/Preview/Publish, refresh and independent server restarts; 1440/768/390-pixel layouts, Urdu/dark mode; Products, inventory edit/reset/optional amounts, delivered/order decisions, Categories, shopping and WhatsApp workflows, rate limits, expired/revoked sessions and MFA protections.

The first broad browser run completed with 16 passes and three failures. Those identified a missing explicit chooser label, published-preview disclosure state retained across tabs, and a security fixture still targeting the old editor layout. The app defects and fixture were corrected. Five affected scenarios then passed in the focused run; the remaining CMS scenario exposed a multipart test-capture assumption. It was replaced with an actual lost-response/retry check, and complete CMS acceptance passed. This was **not** a single all-green 19-test run.

Reproducible focused browser commands:

```powershell
npm.cmd run test:database -- --cms --browser dashboard-polish.spec.ts zz-security.spec.ts --output .local-test-db/dashboard-premium-focused
npm.cmd run test:database -- --cms --browser website-content.spec.ts --output .local-test-db/dashboard-cms-acceptance
$env:MONJI_PERF_PHASE='after'
npm.cmd run test:database -- --cms --browser performance-measure.spec.ts --output .local-test-db/performance-after-browser
```

### Local visual evidence

- [Desktop slider editor](../.local-test-db/dashboard-premium-focused/dashboard-polish-compact-C-f5fa8-reorder-across-screen-sizes-owner-chromium/cms-slider-1440.png)
- [Tablet slider editor](../.local-test-db/dashboard-premium-focused/dashboard-polish-compact-C-f5fa8-reorder-across-screen-sizes-owner-chromium/cms-slider-768.png)
- [Mobile slider editor](../.local-test-db/dashboard-premium-focused/dashboard-polish-compact-C-f5fa8-reorder-across-screen-sizes-owner-chromium/cms-slider-390.png)
- [Urdu mobile dark-mode editor](../.local-test-db/dashboard-cms-acceptance/website-content-website-CM-cfaf1-obile-and-owner-permissions-owner-chromium/cms-editor-urdu-mobile.png)
- [Second history confirmation](../.local-test-db/dashboard-premium-focused/dashboard-polish-history-r-b53c4-lters-Urdu-and-live-records-owner-chromium/history-second-confirm.png)
- [English multipage PDF](../.local-test-db/pdf-evidence/report-en.pdf), [Urdu multipage PDF](../.local-test-db/pdf-evidence/report-ur.pdf), [actual purchase download](../.local-test-db/pdf-evidence/purchase-browser.pdf)

## Files modified or added for this assignment

Performance and CMS:

- `src/services/website-cms.ts`
- `src/lib/catalog.ts`
- `src/lib/website-content.ts`
- `src/lib/admin-context.ts`
- `src/lib/cms-media.ts` (new)
- `src/lib/cms-labels.ts`
- `src/components/admin/navigation.tsx`
- `src/components/admin/website-content-editor.tsx`
- `src/components/admin/website-content-editor.module.css`
- `src/components/admin/website-image-picker.tsx`
- `src/app/admin/website-content-actions.ts`
- `src/app/api/website-media/[id]/route.ts`

History and reports:

- `prisma/schema.prisma`
- `prisma/migrations/202611030001_history_view_archive/migration.sql` (new)
- `prisma/migrations/202611030002_history_seek_index/migration.sql` (new)
- `src/services/admin-readiness.ts`
- `src/services/inventory-history.ts`
- `src/services/inventory-history-reset.ts` (new)
- `src/lib/history-reset-token.ts` (new)
- `src/app/admin/history-actions.ts` (new)
- `src/components/admin/reset-history.tsx` (new)
- `src/lib/dashboard-report-types.ts` (new)
- `src/services/dashboard-reports.ts` (new)
- `src/lib/report-pdf.tsx` (new)
- `src/app/admin/reports/route.ts` (new)
- `src/components/admin/report-export.tsx` (new)
- `src/app/admin/(protected)/products/page.tsx`
- `src/app/admin/(protected)/inventory/page.tsx`
- `src/app/admin/(protected)/inventory/sales/page.tsx`
- `src/app/admin/(protected)/orders/page.tsx`
- `messages/admin.en.json`
- `messages/admin.ur.json`
- `assets/fonts/Amiri-Regular.ttf` (new)
- `assets/fonts/Amiri-OFL.txt` (new)
- `next.config.ts`
- `package.json`, `package-lock.json`

Tests and delivery notes:

- `tests/integration/database.ts`
- `tests/integration/history-reset.ts` (new)
- `tests/integration/dashboard-reports.ts` (new)
- `tests/unit/report-pdf.test.ts` (new)
- `tests/admin-e2e/dashboard-polish.spec.ts` (new)
- `tests/admin-e2e/performance-measure.spec.ts` (new)
- `tests/admin-e2e/website-content.spec.ts`
- `tests/admin-e2e/zz-security.spec.ts`
- `playwright.admin.config.ts`
- `docs/PERFORMANCE_ADMIN_HISTORY_PDF.md` (this report)

Prisma generation also refreshed ignored/generated client output. Local QA scripts and evidence are under ignored `.local-test-db/`.

## Remaining limitations and owner setup

- Both new additive migrations were applied locally; migration validation and readiness passed. No existing ledger entries were archived in the real database during testing.
- Live persistent-storage uploads still require the existing missing private settings: `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_PUBLIC_BUCKET`. Configure these privately through the project's existing storage setup. `.env` was not changed. Upload behavior was verified against isolated local S3-compatible test storage, not a live provider.
- Production build succeeds with the existing backup-path tracing warnings in the unchanged inventory-reset service. Backup behavior was not modified.
- Performance measurements cover local production-build reload/navigation and image/DOM counts. They do not establish internet latency, production storage throughput, or large-scale concurrent PDF capacity.
