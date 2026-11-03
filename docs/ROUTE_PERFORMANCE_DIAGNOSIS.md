# Public route performance investigation

## Findings and changes

The reported `generate-params` time is a development-mode measurement around Next.js's static-path worker, including module loading and route-segment collection. The project's only `generateStaticParams` returns the English and Urdu locales; it contains no database calls. The installed Next.js 16.4.3 source calls `getStaticPaths` for dynamic App Router routes during development. Removing this export did not demonstrate a benefit, so that experiment was reverted. The locale layout, static-generation policy, and navigation destinations are unchanged.

When cached static paths are available, the development server can return them while refreshing them in the background. The terminal phase duration therefore should not be treated as the duration of the locale-array function or assumed to be entirely blocking HTTP response time. References inspected locally: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-static-params.md`, `node_modules/next/dist/server/base-server.js`, `node_modules/next/dist/server/dev/next-dev-server.js`, and `node_modules/next/dist/server/dev/static-paths-worker.js`.

The confirmed avoidable database work was the full catalog read used for footer contact details, the Contact page, and the Categories index. A traced production request performed 12 SQL queries even on Contact, including products, variants, images, discounts, and payment accounts.

Added narrow contact/category readers with React's existing request-scoped `cache`. Catalog and footer reads share settings within a request. Contact settings retain the original defaults/settings/main-office precedence. There is no persistent price, inventory, or website-content cache; owner edits remain visible on subsequent requests. Product, stock, discount, and payment mapping is unchanged.

## Measured database work

These counts are actual PostgreSQL client calls for a completed HTML request, after one warm-up. Instrumentation records table names/counts/timing only, never credentials, SQL parameters, or customer values.

| Route | Before queries | After queries |
| --- | ---: | ---: |
| `/en` | 12 | 12 |
| `/en/categories` | 12 | 6 |
| `/en/contact` | 12 | 5 |
| `/en/categories/kainat-steam` | 12 | 12 |
| `/en/shop` | 12 | 12 |

Categories performs 50% fewer queries; Contact performs 58% fewer. This reduces unnecessary database work, but the response measurements below do **not** establish a latency improvement.

## HTTP measurements

Same local PostgreSQL and business records; existing development server on port 3000 and separate production server on port 3032. Each route had one excluded warm-up followed by seven sequential full-HTML GETs. No image downloads or browser hydration are included. Builds, unit tests, and integration tests were not running during the reported samples. The query-hook diagnostic server was separate from the timing server.

Warm median complete-HTML response times, milliseconds:

| Route | Dev before | Dev after | Production before | Production after |
| --- | ---: | ---: | ---: | ---: |
| `/en` | 411 | 883 | 64 | 98 |
| `/en/categories` | 242 | 588 | 43 | 56 |
| `/en/contact` | 238 | 435 | 33 | 52 |
| `/en/categories/kainat-steam` | 270 | 527 | 40 | 54 |
| `/en/shop` | 326 | 579 | 40 | 65 |

Warm median time to response headers, milliseconds:

| Route | Dev before | Dev after | Production before | Production after |
| --- | ---: | ---: | ---: | ---: |
| `/en` | 406 | 839 | 57 | 86 |
| `/en/categories` | 237 | 582 | 36 | 47 |
| `/en/contact` | 234 | 428 | 29 | 44 |
| `/en/categories/kainat-steam` | 265 | 501 | 34 | 47 |
| `/en/shop` | 319 | 573 | 35 | 56 |

The local production build was much faster than development both before and after. After-run timings were slower across all routes, including the catalog routes whose query count did not change. There is no demonstrated end-to-end speedup from the focused query optimization. Sequential runs on a shared workstation cannot isolate all machine/runtime variance; do not interpret the query reduction as proof of faster navigation or dismiss the observed slower samples.

The excluded first observed homepage request was 1,262 → 3,731 ms in development and 1,173 → 1,896 ms in production. These are not controlled cold-start repetitions: the development server was already running and received HMR updates, whereas the production process was newly started. They show that initial module loading remains significant; the warm table does not represent first-load latency.

An earlier development run overlapped a build and was excluded. The temporary no-`generateStaticParams` experiment also showed no improvement and is not the shipped implementation. No framework internals or development-server behavior were patched.

Because the first after-run was slower, the same seven-sample protocol was repeated after all regression tests had stopped. Both repeat runs were quiet; they were sequential, not concurrent:

| Route | Repeated dev | Repeated production |
| --- | ---: | ---: |
| `/en` | 1208 | 93 |
| `/en/categories` | 589 | 58 |
| `/en/contact` | 433 | 53 |
| `/en/categories/kainat-steam` | 427 | 53 |
| `/en/shop` | 530 | 66 |

Finally, the saved original four caller/catalog files were temporarily restored in the existing development server, measured, then the optimized files were restored byte-for-byte and measured again. This checks the current runtime without comparing only against the earlier baseline. Results remained mixed:

| Route | Original-code control | Optimized-code control |
| --- | ---: | ---: |
| `/en` | 758 | 1131 |
| `/en/categories` | 414 | 455 |
| `/en/contact` | 374 | 312 |
| `/en/categories/kainat-steam` | 511 | 587 |
| `/en/shop` | 953 | 720 |

These are median complete-HTML milliseconds. Contact improved in this control; Categories did not. Catalog routes with unchanged query counts moved substantially in both directions. The experiments do not establish a consistent latency gain or isolate the reason for all development timing variation. All observations are retained rather than reporting only the fastest samples. No source changes were made after the tested optimized implementation; the temporary original-code control was fully reverted.

## Browser navigation measurements

Chromium, desktop viewport, three fresh contexts per mode. Sequence: Home → Categories → Kainat Steam category → Shop → Contact. Measurements include click actionability and waiting for destination content, with existing prefetch behavior retained.

| Destination | Dev before | Dev after | Production before | Production after |
| --- | ---: | ---: | ---: | ---: |
| Categories | 561 | 635 | 408 | 425 |
| Kainat Steam category | 227 | 425 | 75 | 229 |
| Shop | 666 | 1077 | 390 | 397 |
| Contact | 583 | 455 | 393 | 393 |

All values are median milliseconds. Samples varied substantially; these are not statistical proof of improvement. The request logs showed normal RSC navigation and background prefetching, without a demonstrated request loop. Prefetch settings, links, loading boundaries, and scroll behavior were preserved. No browser page errors occurred in the measurement runs.

## Files changed for this task

- `src/lib/store-reads.ts`: narrow request-memoized contact/category/settings reads.
- `src/lib/business.ts`: shared, unchanged contact precedence.
- `src/lib/catalog.ts`: reuse category/settings readers and contact resolver; product queries and returned pricing/stock mapping retained.
- `src/components/store/footer.tsx`: request contact details without the full catalog.
- `src/app/[locale]/contact/page.tsx`: use the contact reader.
- `src/app/[locale]/categories/page.tsx`: use the category reader.
- `tests/unit/store-reads.test.ts`: six focused tests for query scope, precedence, and honest unavailable/empty states.
- This report.

No schema, migration, environment, dependency, CSS, translation, auth, checkout, order, or inventory files were changed. The repository was already untracked before this task; the change scope was reviewed against source copies captured before editing.

## Verification

- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed.
- `npm.cmd test`: 279 tests passed in 33 files, including the six new narrow-read tests.
- `npm.cmd run build`: passed. Two pre-existing tracing warnings remain in unchanged `src/services/inventory-reset.ts` about broad local backup paths; they were present in the baseline build too.
- Before/after HTTP benchmarks, query traces, and Chromium click-navigation runs: executed as described above.
- Source comparison: component markup for Footer, Contact, and Categories is identical; catalog product/price/stock/payment mapping and the locale layout are unchanged.
- Read-only business-record checksum verification: passed for products, variants, images, categories, orders/items/status history, stock movements, manual sales/items/payments, payment entries, users, and accounts.
- `npm.cmd run test:database -- --cms --browser categories-navigation.spec.ts whatsapp-order.spec.ts website-content.spec.ts zz-security.spec.ts dashboard-polish.spec.ts ivory-responsive.spec.ts --max-failures=1 --output .local-test-db/route-perf-regression`: passed, 123 PostgreSQL integration checks and 18 Chromium browser tests (10.5 minutes). Fixtures used a separate temporary PostgreSQL cluster and local S3-compatible test storage, not the business database.
- Browser coverage: stable Categories navigation/refresh/history/empty states; 25/50 kg variants and cart; checkout and WhatsApp requests without duplicate reservations; CMS image upload/draft/preview/publish, slider and dual logos; owner access, invalid/expired sessions, MFA/rate-limit safeguards; reports/history; seven viewport widths across both locales and themes (252 storefront page/viewport combinations).

A preliminary JSDOM-only HTML fingerprint comparison was discarded: it selected the first `<main>` before React applied streamed Suspense fragments, comparing loading-shell content with destination content. It is not evidence of a UI regression or a successful visual comparison. Browser assertions against rendered pages are used instead.

Raw measurements and browser evidence are retained in ignored `.local-test-db/route-performance/` and `.local-test-db/route-perf-regression/`. Benchmark helpers and logs are local QA artifacts, not application code.

Rendered screenshots inspected: [desktop Categories](<../.local-test-db/route-perf-regression/ivory-responsive-Ivory-storefront-responsive-matrix-en-light-owner-chromium/en-light-1440-categories.png>) and [mobile Urdu Contact](<../.local-test-db/route-perf-regression/ivory-responsive-Ivory-storefront-responsive-matrix-ur-light-owner-chromium/ur-light-375-contact.png>). These contain isolated test fixtures, not business inventory.

## Limits and owner action

The query reduction is verified; faster end-to-end responses are not. Development worker/compilation overhead remains. Cold starts, hosted networks, production traffic, and a large production catalog were not benchmarked. No speculative global caching or navigation changes were added to chase development timings.

For a local production preview of the existing build, use `npm.cmd run start -- --hostname 127.0.0.1 --port 3032` while that port is free. This is local only. The owner's existing development server was preserved; temporary benchmark servers were stopped. No push, deployment, database reset, or business-record modification was performed.
