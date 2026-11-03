# Dual-theme branding and premium presentation

## Completed work

The header, mobile menu and footer now display the approved light logo in light mode and the approved gold/ivory logo in dark mode. Existing theme controls switch the artwork through CSS without adding separate theme state or hydration-dependent logo selection. Both original PNG files are preserved byte-for-byte; no artwork was redrawn, cropped, recolored or regenerated.

The previous implementation had one static image and no CMS logo controls. Two image slots now live in the existing **Other Website Sections** JSON document. This is the smallest configuration extension: **no Prisma schema change, migration, new API, new server action or new storage architecture**. Older documents receive defaults when read, preserving their saved copy and image choices. Rendering these defaults does not rewrite existing published records.

The existing content read supplies only the two image definitions to a small branding provider. Existing upload, media selection, owner authorization, version checks, audit logging, shared-reference deletion protection and draft/publish services are reused unchanged. The owner-only preview renders saved draft branding; the public website uses published branding.

## Owner workflow

1. Open **Website Content → Homepage → Brand logos / Other Website Sections**.
2. Replace **Light mode logo** or **Dark mode logo**, using Upload New Image or Choose Existing Image.
3. Save Draft and Preview Draft. Publish Changes when ready.

These controls replace complete raster images. Individual lettering, rice elements and taglines inside a PNG are not independently editable. Removing a selection restores its approved bundled default. Previously published/draft references continue to protect shared media from deletion.

## Visual refinements

- Kept the requested ivory/white/gold foundation and charcoal dark theme, with green limited to subtle accents.
- Introduced a stable, contained logo canvas in both themes so the different source proportions remain undistorted. Light artwork is **1536 × 1024**; dark artwork is **2172 × 724**. Original transparent margins remain part of the approved files.
- Kept the external existing tagline visible for the light artwork. Dark artwork already contains the approved tagline; the duplicate external line is visually hidden while its reserved space keeps the placement stable.
- Refined active navigation weight, neutral icon surfaces and logo alignment. Phones use a deliberate two-row header with centered branding above accessible shopping controls. Desktop/tablet retain the established horizontal navigation/menu behavior.
- Preserved all existing storefront content, routes, category/product imagery, pricing, bag selection, quantity/cart/checkout workflows and hero slider settings, timing, transitions and CTA destinations. Existing premium card, form and footer styling was retained where it already met the brief.
- Added English/Urdu labels and a short explanation inside the existing content editor. The five main CMS tabs and all slider controls remain present.

The [Organic Store reference](https://websitedemos.net/organic-shop-02/) and [Astra eCommerce gallery](https://wpastra.com/website-templates/ecommerce/) were reviewed again for food imagery hierarchy, straightforward navigation and consistent shopping presentation. The earlier visual review of those references remains relevant; no template code, product images, business claims, offers or reviews were copied. No WordPress/Astra/WooCommerce/Elementor packages or new dependencies were installed.

## Exact files modified or added

- `public/images/monji-brand-logo-dark.png` — new approved dark artwork, copied unchanged. The existing light PNG remains unchanged.
- `src/lib/branding.ts` — new public logo defaults and image types.
- `src/lib/cms.ts` — two image slots in the existing document, backward-compatible default normalization.
- `src/components/store/brand-mark.tsx` — branding provider and CSS-selected paired images.
- `src/app/[locale]/layout.tsx` — passes published branding from the existing content read.
- `src/app/admin/website-content/preview/[locale]/[page]/page.tsx` — passes owner-only draft branding to previews.
- `src/components/admin/website-content-editor.tsx` — exposes the two slots through the existing image pickers and toolbar.
- `src/lib/cms-labels.ts` — bilingual labels/instructions.
- `src/app/storefront.css` — paired-logo, header and navigation presentation.
- `tests/unit/website-cms.test.ts` — legacy-document/default/custom/null-selection coverage.
- `tests/admin-e2e/ivory-responsive.spec.ts` — visible theme variant/source and contained-canvas assertions.
- `tests/admin-e2e/website-content.spec.ts` — complete owner logo replacement/publish/persistence/reference-protection scenario.
- `docs/DUAL_LOGO_BRANDING.md` — this report.

Product, inventory, ordering, payment, authentication, API and existing CMS service implementations were not modified. Root environment settings and configuration files were not changed. Comparison files, inspection utilities and screenshots remain ignored local QA artifacts.

## Actual verification

| Check | Result |
| --- | --- |
| `npm.cmd run build` | Passed: Prisma generation, TypeScript and production build. |
| `npx.cmd tsc --noEmit` | Passed. |
| Targeted ESLint on the changed branding/CMS/test modules | Passed. |
| `npx.cmd vitest run tests/unit/website-cms.test.ts` | **11 tests passed**, including backward compatibility for existing documents. |
| Existing isolated PostgreSQL harness | **123 checks passed**. |
| Production-build Chromium regression | **18 browser tests passed in one run**, 7.0 minutes. |
| Responsive matrix | **252 page/viewport/language/theme combinations passed**. |
| Dedicated hero check | **28 additional combinations passed**. |
| Original/project image hashes | Both approved artwork files unchanged. |
| Read-only business comparison | Reviewed business records, order events and stock balances unchanged. |

Responsive widths: **320, 375, 430, 768, 1024, 1440 and 1920px**. The matrix covers English/Urdu, light/dark, Home, Categories, Shop, product details, populated Cart/Checkout, About Us, Contact and Track Order. It checks page overflow, header/control alignment, image fitting/loading, theme backgrounds, RTL, category columns, mobile menus, cart totals and language/theme controls. Selected screenshots were visually reviewed.

The new branding browser scenario uploads separate light/dark fixtures through the actual native file picker, saves a draft, verifies public content is unchanged, previews privately, publishes, switches themes, checks header/footer URLs and reload persistence, verifies PostgreSQL JSON values, and confirms deletion is blocked while a published logo is referenced. The existing suite also exercises CMS uploads/replacement/removal, slider autoplay/arrows/dots/keyboard/swipe/reduced motion, WhatsApp ordering on both locales/devices, private tracking, owner dashboard access, history/PDF exports, CSRF/rate limits, expired/revoked sessions and MFA protections.

All mutations used isolated test PostgreSQL and S3-compatible fixture storage. No real order was placed, stock adjusted, customer record changed or WhatsApp message sent. Fixture prices/images/contact details in screenshots are not business updates.

Reproduce:

```powershell
npm.cmd run build
npx.cmd tsc --noEmit
npx.cmd vitest run tests/unit/website-cms.test.ts
npm.cmd run test:database -- --cms --browser ivory-responsive.spec.ts categories-navigation.spec.ts whatsapp-order.spec.ts website-content.spec.ts zz-security.spec.ts dashboard-polish.spec.ts --max-failures=1 --output .local-test-db/dual-logo-browser
```

### Evidence

- [Browser run status](../.local-test-db/dual-logo-browser/.last-run.json)
- [252 responsive results](../.local-test-db/dual-logo-evidence/responsive-results.json)
- [Desktop dark branding](../.local-test-db/dual-logo-evidence/en-dark-1440-home.png)
- [320px dark header](../.local-test-db/dual-logo-evidence/en-dark-320-home.png)
- [320px Urdu light header](../.local-test-db/dual-logo-evidence/ur-light-320-home.png)
- [Desktop footer](../.local-test-db/dual-logo-evidence/en-dark-1440-footer.png)
- [Private branding preview](../.local-test-db/dual-logo-evidence/branding-private-preview.png)
- [Published replacement in dark mode](../.local-test-db/dual-logo-evidence/branding-published-dark.png)
- [Artwork hash/dimension and storage-presence check](../.local-test-db/dual-logo-check.json)

## Remaining limitations and owner actions

- The existing local environment lacks `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_PUBLIC_BUCKET`. **Configure these privately in the existing storage setup before uploading new images to a live provider.** No credentials were invented, exposed or changed. Dashboard upload/persistence was verified against isolated S3-compatible storage; a live provider was not tested. Selecting existing bundled logos works without those credentials.
- Chromium desktop/mobile emulation was tested. Firefox, Safari and physical devices were not tested. This is not a full accessibility certification or a production performance benchmark.
- The build retains the two existing backup-path tracing warnings in the unchanged inventory-reset service; compilation passed.
- No migrations are needed. Refresh the running site for default theme-aware logos. If an existing development process serves stale output, restart that process once.
- No deployment, GitHub push, database reset, genuine business-data edit or unrelated feature work was performed.
