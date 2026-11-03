# Approved logo and reference-guided storefront refinements

## Scope and baseline

The existing storefront already had the approved ivory, charcoal and gold theme, responsive cards/forms, a compact footer and a working CMS-driven slider. These were retained rather than rebuilt. Before editing, the shared `BrandMark` rendered a text wordmark only; it did not use the supplied owner-approved image. Existing sources were copied to an ignored local comparison directory and a read-only business-record checksum was recorded.

This assignment changes presentation only. No database schema, migrations, server actions, API handlers, authentication, queries, business calculations, routes, form handlers, cart state, order logic, SEO metadata or configuration files were changed.

## References reviewed

The [Organic Store live demo](https://websitedemos.net/organic-shop-02/), its [Astra template page](https://wpastra.com/templates/organic-shop-02/) and the [Astra eCommerce gallery](https://wpastra.com/website-templates/ecommerce/) were accessed. Organic Store and the gallery were also inspected in Chromium. The useful patterns were a clearly separated logo/navigation area, straightforward shopping actions, strong food imagery and consistent product presentation.

Direct web fetches of the gallery's Be Bold and Brandstore live previews returned HTTP 403. Their complete live designs were not claimed as inspected. The accessible references and the user's written specifications guided this incremental refinement. No template packages, WordPress tooling, business text, product imagery, offers, reviews or shipping claims were copied into Monji Brand.

## Visual work completed

- Copied the supplied PNG to `public/images/monji-brand-logo.png`. The source and project copies matched byte-for-byte by SHA-256. Its full **1536 × 1024** canvas and **3:2** ratio are preserved: no redrawing, regeneration, cropping, recoloring or background editing.
- The shared brand component uses Next.js Image in the header, mobile navigation and footer. Existing home-link destinations, accessible labels and the visible “Have a rice day” tagline remain intact. The footer's only JSX change is a presentation-size prop.
- Added responsive logo sizing: 104px on desktop, 90px on mobile, 78px on the narrowest phones and 156px in the footer. Intrinsic dimensions reserve the correct space; `object-fit: contain` preserves the entire supplied artwork.
- Kept the existing ivory/gold/charcoal palette and coordinated dark mode. Added the requested restrained `#173B2D` green accent to available-stock text, with a lighter readable counterpart in dark mode. It is not used as a large background.
- Refined product-card price hierarchy and link target sizing, tracking-form field spacing and compact desktop footer navigation/padding. Increased the small mobile announcement text while retaining its content.
- Existing responsive grids, hero image cropping, slider arrows/indicators, card/form styling and page typography were retained where they already met the brief. No slider settings, content, timing, animation declarations, image records, slide order or CTA destinations changed.

Shared header/footer branding appears on Home, Categories, Shop Rice, product details, Cart, Checkout, About Us, Contact and Track Order. Product-card refinements affect the existing listings; tracking-form spacing affects the existing lookup form. The admin dashboard was not redesigned.

## Performance and asset management

The approved source PNG is about 1.9 MB, but its existing Next.js image-optimization path serves appropriately resized variants. In a local read-only request for the selected narrow-header image URL, the returned PNG variant was **4,791 bytes**. Exact formats and sizes depend on request headers and viewport; this is a sample, not a production speed benchmark. No new fonts, libraries, animation systems or application data-fetching requests were added.

The existing public-image mechanism supports this static logo without backend changes. The current Website Content Manager has no logo slot/replacement control. No new logo-management feature or database field was added under this design-only assignment. Existing CMS image and slider management remain unchanged.

## Exact modified/added files

- `public/images/monji-brand-logo.png` — supplied original, copied unchanged.
- `src/components/store/brand-mark.tsx` — approved image rendering and a presentation-only size option.
- `src/components/store/footer.tsx` — footer logo size option only; all data fetching and content preserved.
- `src/app/storefront.css` — scoped presentation refinements.
- `tests/admin-e2e/ivory-responsive.spec.ts` — verifies the approved logo in both header/footer, its source, ratio, fitting and loading within existing responsive checks.
- `docs/APPROVED_LOGO_DESIGN_REFINEMENTS.md` — this report.

No header navigation handlers or other application TSX files were edited. Comparison copies, reference screenshots, inspection utilities and test artifacts are ignored local QA files under `.local-test-db/`.

## Verification

| Actual check | Result |
| --- | --- |
| Production build (`npm.cmd run build`) | Passed, including Prisma client generation and Next TypeScript checks. |
| `npx.cmd tsc --noEmit` | Passed. |
| Targeted ESLint for brand component, footer and responsive spec | Passed. |
| Existing isolated PostgreSQL regression harness | 123 integration checks passed. |
| Chromium acceptance run | **17 tests passed in one run**, 9.6 minutes. |
| Responsive matrix | **252 page/viewport/locale/theme checks passed**. |
| Dedicated hero presentation check | **28 additional width/locale/theme checks passed**. |
| Original/project PNG SHA-256 comparison | Identical, original design file preserved. |
| Read-only business-record comparison | Reviewed business records, order lifecycle events and stock balances unchanged. |

The responsive matrix covers **320, 375, 430, 768, 1024, 1440 and 1920px**, English and Urdu, light and dark mode. It opens Home, Categories, Shop, product details, populated Cart, populated Checkout, About Us, Contact and Track Order. It verifies no page overflow, wrapped/overlapping header controls, clipped form controls, distorted/broken images; correct theme backgrounds and RTL; category columns; mobile menu access; theme/language switching; cart totals and checkout controls. Added logo assertions check the actual header/footer source, the full 3:2 ratio, `contain` fitting and successful loading. Selected screenshots were also visually reviewed.

Functional coverage includes Categories click/refresh/back/forward navigation, product selection, both bag sizes, quantity and cart behavior, checkout validation and WhatsApp ordering in English/Urdu on mobile/desktop, private tracking and anonymous receipt protection, owner login/dashboard routes, history/PDF exports, CMS uploads/selection/replacement/removal protections, draft/preview/publish/persistence, slider autoplay/pause/arrows/dots/keyboard/swipe/reduced motion, and session/MFA/rate-limit protections.

Fixture mutations were confined to the existing isolated PostgreSQL/local storage harness. Test prices, contact values and categories visible in screenshots are **QA fixtures**, not changes to the real storefront. External WhatsApp navigation was intercepted; no message was sent. Existing stock-in/out, order lifecycle, reservations, sales/payment and ledger rules were covered by the database regression checks without changing their implementation.

Reproduction:

```powershell
npm.cmd run build
npx.cmd tsc --noEmit
npx.cmd eslint src/components/store/brand-mark.tsx src/components/store/footer.tsx tests/admin-e2e/ivory-responsive.spec.ts
npm.cmd run test:database -- --cms --browser ivory-responsive.spec.ts categories-navigation.spec.ts whatsapp-order.spec.ts website-content.spec.ts zz-security.spec.ts dashboard-polish.spec.ts --max-failures=1 --output .local-test-db/approved-logo-browser
```

### Local evidence

- [Successful browser-run status](../.local-test-db/approved-logo-browser/.last-run.json)
- [252 responsive results](../.local-test-db/approved-logo-evidence/responsive-results.json)
- [Desktop homepage and logo](../.local-test-db/approved-logo-evidence/en-light-1440-home.png)
- [320px Urdu dark homepage](../.local-test-db/approved-logo-evidence/ur-dark-320-home.png)
- [Tablet Categories](../.local-test-db/approved-logo-evidence/en-light-768-categories.png)
- [Dark product details](../.local-test-db/approved-logo-evidence/en-dark-1440-product.png)
- [320px Checkout](../.local-test-db/approved-logo-evidence/en-light-320-checkout.png)
- [Desktop footer](../.local-test-db/approved-logo-evidence/en-light-1440-footer.png)
- [Logo dimensions and resized-image sample](../.local-test-db/approved-logo-reference/brand-inspection.json)

## Remaining limitations and owner actions

- Logo replacement through the CMS is not currently supported; the supplied logo uses the existing static public-asset mechanism. Adding a logo setting would be functional development and was intentionally outside scope.
- Chromium desktop/mobile emulation was tested. Firefox, Safari and physical devices were not tested. The checks are not a full accessibility certification or production performance benchmark.
- The build retains two pre-existing backup-path tracing warnings in the unchanged inventory-reset service. They did not block compilation. No unrelated backend changes were made to remove them.
- No new configuration is required. Refresh the existing website to view the branding. If an already-running development process serves stale output, restart that process once rather than launching a second dev server.
- No database reset, real business-data edits, GitHub push or deployment was performed.
