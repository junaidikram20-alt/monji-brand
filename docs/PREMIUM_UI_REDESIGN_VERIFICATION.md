# Premium UI redesign verification

Date: 29 October 2026 (Asia/Karachi). Scope: presentation and interactions in the existing Monji Brand application.

## Design and pages

- Homepage: an ivory editorial composition with a larger Cormorant headline, terracotta italic accent, an intentionally cropped rice photograph, forest-green bag-size caption, numbered category sections, and a quieter story section. The default headline is “Exceptional Rice. Everyday Moments.” Existing database-authored website copy still takes precedence.
- Header: refined approved wordmark/tagline, active-link rules, sticky scroll treatment, live cart count, language/theme controls, and an animated mobile drawer. The drawer contains its own language, theme and cart controls, traps keyboard focus, supports Escape and overlay dismissal, makes the background inert, locks scrolling, and restores focus/scrolling when closed.
- Categories/listings: responsive editorial image cards and database-driven navigation; product cards have stock states, real prices/discounts, distinct detail links and a one-bag quick-add action only for eligible variants. Interactive buttons are outside links, avoiding nested controls.
- Product details: clearer two-column presentation, prominent bag choices, refined quantity controls, thumbnails, a native modal image lightbox, and accessible cart feedback. The lightbox supports Escape, focus restoration and background scroll locking; its larger image loads only when opened. Existing quantity, price and bag-switch calculations were reused.
- Cart/checkout: structured line items, a clear order summary, delivery form styling and an explanatory three-stage progress list. Pending offline request receipts now explicitly state that the owner will contact the customer to arrange delivery/payment. No online collection or automatic confirmation was added.
- About/Contact: coordinated typography, image treatment, leadership card borders/radii, contact cards and business locations. Original portraits, approved leadership text and actual addresses are preserved. Phone/email links work; no unsupported contact-delivery form was added.
- Footer: forest-green multi-column layout, the approved wordmark/tagline, navigation including Categories, actionable contact details, both business locations, dynamic year and retained illustrative-image disclosure.
- Owner workspace: icon navigation with active-route state, a mobile scrollable navigation rail, denser overview cards, consistent forms/tables, notification emphasis and refined independent bag/image cards. Existing protected server layout and business actions remain responsible for authorization.

## Shared design system

DM Sans replaces Inter for Latin body text, navigation and controls. Cormorant Garamond remains the editorial heading font; Noto Nastaliq Urdu remains the Urdu font. Fonts use Next.js optimization and self-hosting, with swap behavior. English is LTR and Urdu is RTL.

Requested palette tokens are Forest Green #153D32, Warm Ivory #FAF7F0, Champagne Gold #C9A66B, Terracotta #B96D50, Charcoal #24302B and Neutral Gray #EAE8E1. Gold and terracotta have darker text roles where needed for readability; the dark theme has coordinated surfaces and lighter text/accent roles. Buttons, fields, focus outlines, borders, radii, shadows and spacing are shared across the presentation.

Interactions use existing React, Next.js, CSS and Lucide. No new dependency was added. Hover, reveal, drawer and image transitions respect reduced-motion preferences. A working back-to-top control appears only after scrolling.

## Functional scope preserved

No service, authentication implementation, payment verification code, Prisma schema, migration, environment setting or business record was changed by this redesign. The project was not rebuilt from scratch. Existing server-side validation, precise money arithmetic, stock reservations, independently editable bag variants, uploads, discounts, image snapshots, order notifications, manual payment review and explicit owner confirmation are preserved.

The real local database was checked read-only: 4 parent products, 8 variants, 0 stock movements, 0 orders and 0 discounts. Unconfigured prices, zero stock and draft visibility were not changed to populate the design. Populated shopping and owner workflows were tested with isolated PostgreSQL fixtures.

## Verification

- Baseline `npm.cmd run build`: passed before implementation.
- Final `npm.cmd run build`: passed.
- `npx.cmd vitest run --maxWorkers=2`: 191 tests passed across 18 files.
- Public browser suites: 28 passed, 2 intentionally skipped duplicate mobile viewport matrices. Both desktop and mobile projects exercise real navigation, original portrait decoding, language/theme switching, bag selection, unavailable-cart protection, native lightbox, saved owner-theme hydration and reduced-motion controls.
- `npx.cmd tsx scripts/database-test-runner.ts --browser`: 55 PostgreSQL integration checks and the legacy migration-preservation fixture passed; all 10 owner browser scenarios passed in the final run.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed with no warnings.
- `npm.cmd run admin:check`: READY against the existing real local database.

Public browser suites were run with `node node_modules/playwright/cli.js test --workers=2` in a child environment containing empty `DATABASE_URL`/`DIRECT_URL` and `CATALOG_PREVIEW_MODE=true`. The project's actual environment file was not edited. The owner runner creates an isolated PostgreSQL cluster and guards fixture access; it does not seed the business database.

Final assertion results: **191 unit tests, 55 PostgreSQL checks, 28 public browser tests and 10 owner browser scenarios passed**. Two duplicate mobile viewport-matrix tests are intentionally skipped because the desktop project already exercises those widths; touch navigation and interactions run in the mobile project. No test assertions failed in the final runs. The earlier owner hydration failure was fixed and the full owner suite rerun.

**Windows harness cleanup limitation:** after Playwright printed all 10 scenarios passed, the parent database runner remained waiting to exit. The test web server closed, but the isolated PostgreSQL port 64697 still accepted TCP connections even though its recorded postmaster PID 21868 was unavailable to process inspection and `pg_ctl stop` reported “No such process”. Clean cluster shutdown therefore could not be confirmed. Only the identified completed Node test wrapper was stopped; the real PostgreSQL service on port 5432 was not targeted. Consequently the enclosing command did not have a normal successful exit, despite all database and browser assertions passing. This harness/dependency cleanup issue remains unresolved and was not hidden by changing assertions, authentication, business data or application code. Its isolated data directory is `.local-test-db/9262c93f3f8d51d8`; the runner implementation was left unchanged because this assignment covers UI work.

Responsive matrices cover **360, 390, 768, 1024, 1440 and 1920 px**, both languages and themes. Public matrices cover home, shop, product details, cart, checkout, About, Contact and tracking. The populated owner matrix covers overview, products, the two bag cards, inventory, orders, discounts, payments, notifications, website content and settings; populated shopping pages are also checked in both languages/themes. Browser checks collect page errors and relevant React/hydration console errors.

The broader owner regression suite verifies actual image upload/replacement/removal independently for both bags, stock-in/out and reserved inventory, large valid quantities beyond 999, separate cart sizes, discounts, offline requests, notifications, independent payment verification, explicit confirmation, anonymous/nonowner rejection, expired/revoked sessions, MFA, recovery-code replay and logout.

A separate read-only browser check against the running isolated catalog combined name search, a real database category, the 50 kg size and in-stock filtering, and returned exactly the expected configured fixture product. No business database was used for that check.

Visual captures were reviewed for English desktop and Urdu dark mobile homepage layouts and unchanged leadership portraits. Selected evidence is retained locally in the ignored `.local-test-db/ui-redesign-review/` directory; Playwright also writes its usual ignored screenshots and traces.

The populated checkout and desktop/mobile owner bag cards were also visually reviewed. Nine computed foreground/background contrast checks passed: normal text roles and buttons exceed 4.5:1 (4.88:1–13.64:1); the large terracotta heading accent is 3.66:1, exceeding the large-text threshold of 3:1. These targeted checks do not claim a full accessibility audit.

The expanded owner matrix caught an existing persisted-dark-theme hydration mismatch: the server rendered “Dark mode” while the first client render said “Light mode”. The theme label now uses the existing hydration-safe mounted snapshot, matching server and initial client output. A development reproduction returned zero page errors after the fix; dedicated desktop/mobile login regressions also passed. Authentication and logout behavior were left intact. An early gallery-key collision introduced during the visual work was likewise corrected before the final unit run.

## Files changed

Presentation foundations:

- `src/app/globals.css`
- `src/app/storefront.css`
- `src/app/admin/admin.css` (new)
- `src/app/[locale]/layout.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/(protected)/layout.tsx`

Pages and reusable components:

- `src/app/[locale]/page.tsx`
- `src/app/[locale]/cart/page.tsx`
- `src/app/[locale]/checkout/page.tsx`
- `src/app/[locale]/order/[reference]/page.tsx`
- `src/components/store/header.tsx`
- `src/components/store/footer.tsx`
- `src/components/store/product-grid.tsx`
- `src/components/store/product-detail.tsx`
- `src/components/store/about-leadership.module.css`
- `src/components/store/card-add.tsx` (new)
- `src/components/store/image-viewer.tsx` (new)
- `src/components/store/back-to-top.tsx` (new)
- `src/components/store/order-steps.tsx` (new)
- `src/components/admin/navigation.tsx` (new)
- `src/components/admin/controls.tsx` (theme-label hydration fix only; logout unchanged)

Localization and tests:

- `messages/store.en.json`, `messages/store.ur.json`
- `messages/admin.en.json`, `messages/admin.ur.json`
- `tests/e2e/storefront.spec.ts`
- `tests/e2e/business-products.spec.ts`
- `tests/e2e/premium-redesign.spec.ts`
- `tests/admin-e2e/master.spec.ts`
- `tests/admin-e2e/presentation.spec.ts` (new)
- This report. Prisma generated files were refreshed by existing build/typecheck commands, without a schema change.

About and Contact page structures and business information were retained; their redesign uses shared presentation styles. The existing Git working tree treats project files as untracked, so this manifest identifies edits rather than implying a clean committed baseline diff.

## Local review and limits

Review `http://localhost:3000/en`, `/en/shop`, `/en/about`, `/en/contact`, `/en/cart`, `/en/checkout` and the equivalent `/ur/` routes. Sign in privately at `/admin/login` for the owner workspace.

Real products remain hidden drafts until the owner supplies genuine prices, images and stock and enables ordering. Existing production image-storage configuration remains a deployment prerequisite. No deployment, domain configuration, external-storage live test, field Core Web Vitals measurement or formal accessibility certification was performed. Automated geometry, keyboard, image, localization and regression checks support the local results; they do not substitute for production field measurements.

Nothing was pushed to GitHub or deployed. No database reset or business-data seeding was performed.

No known local functional regression remains from this change. Existing PostgreSQL adapter query-concurrency deprecation warnings appear in isolated test output and did not fail the workflows; dependency changes were outside this UI scope. The local development server was checked: `/en`, `/ur` and `/admin/login` return HTTP 200; anonymous `/admin/inventory` redirects to `/admin/login`. It remains available on port 3000.
