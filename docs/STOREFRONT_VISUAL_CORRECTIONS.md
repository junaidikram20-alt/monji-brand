# Storefront visual corrections

29 October 2026 — focused correction of the existing storefront, not a rebuild.

## Changes

| Element | Previous presentation | Corrected presentation |
| --- | --- | --- |
| Desktop hero heading | Up to 101px, dramatic italic accent | Maximum 64px, regular serif, controlled 500px text width |
| Page headings | Up to 72px | Maximum 52px; 36px on small screens |
| Main section headings | Up to 58px | Approximately 32–42px |
| Hero/body text | Commonly 13–14px | 16–17px for primary reading text |
| Desktop navigation | 12px | 14px, aligned active underline |
| Header height | 100px | 80px desktop, 72px mobile |
| Hero layout | Uneven columns and a floating bag-size panel | 48% text / 52% image; bag information sits beneath the photo |
| Hero image | Large dramatic corner curve | Controlled landscape crop with 12px corners |
| Sections | Up to 70px vertical padding | 48px desktop, 36px mobile |
| Single-product category | One small card in a mostly empty four-column row | Centered horizontal feature card on desktop, stacked card on mobile |
| Leadership | Large square portraits above long cards | Smaller portraits beside names/roles, full-width descriptions beneath |

The storefront uses a consistent maximum 1240px container. Buttons have restrained hover movement, existing focus/reduced-motion behavior remains, and language/theme/cart controls have matching bordered treatments. The footer invitation is subordinate interface text rather than another oversized headline.

The requested refined palette is scoped to the storefront: forest #143C32, cream #F5F1E8, brass #C4A16A, clay #A35F46 and ink #252D29. Dark-mode surface/text roles remain coordinated. Admin tokens and styling were not changed.

## About Us composition

The existing title/introduction now sits beside a controlled rice photograph. A compact contrasting section explains the approved rice selection, bag sizes, ordering choices and business locations. Leadership has its own clear heading/introduction and two balanced profile cards; the business-location cards remain below.

Both original team files, names, designations, approved descriptions and business addresses are preserved. Portrait changes are CSS cropping only, including a slight crop of the existing border around Raheel's photo. No faces, image files, biographies, credentials or company history were generated or altered. Existing translation strings were reused; the generic story heading on About was replaced with the existing “Our rice selection” label.

## Pages affected

- Homepage: hero, category collection, story, section spacing, shared header/footer.
- About Us: introductory composition, selection section, leadership and location hierarchy.
- Category/listing pages: disciplined page-heading scale and the sparse single-product layout.
- Product details: controlled heading/body scale and shared navigation treatment; packaging photos retain contain rendering.
- Other storefront routes inherit the same container, header, text/link/control and footer refinements.

No admin redesign, database mutation, schema/migration change, pricing change, stock adjustment, image association change, authentication change, quantity calculation change, cart calculation change or order-request change was made.

## Files modified

1. `src/app/storefront.css`
2. `src/app/[locale]/page.tsx` — image sizing hints only; hero content preserved.
3. `src/app/[locale]/about/page.tsx`
4. `src/components/store/about-leadership.tsx`
5. `src/components/store/about-leadership.module.css`
6. `tests/e2e/storefront-correction.spec.ts` — new composition and screenshot checks.
7. This report.

Existing Next.js build/typecheck commands regenerated their normal generated artifacts without a schema change. No package, environment, service, authentication or admin source file was edited.

## Verification

- `npm.cmd run build`: passed.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run lint`: passed without warnings.
- `npx.cmd vitest run --maxWorkers=2`: 191 tests passed in 18 files, including configured bag switching, large quantities, cart selection and money/discount validation.
- The initial dedicated visual run passed both locale scenarios. Manual screenshot inspection then identified the sparse category grid; it was corrected before the final run.
- Final production-build browser run: **30 tests passed, 4 intentionally skipped, 0 failed**. The skipped cases duplicate the same viewport matrices in the touch project; touch navigation and functional tests still run there.

The executed browser command was `node node_modules/playwright/cli.js test --workers=2`, launched in the isolated child environment described below. Existing browser checks additionally cover widths 320, 360, 768 and 1024px. A 320px Urdu header overflow was caught in an intermediate run, corrected with a narrow-screen control layout, and the entire suite was rerun successfully. No assertion was weakened.

The final browser run uses a child environment with empty `DATABASE_URL`/`DIRECT_URL` and explicit `CATALOG_PREVIEW_MODE=true`. No business prices, stock or product records are inserted. It runs the existing desktop/touch suites plus the correction matrix against the production build.

The correction matrix captures **48 screenshots**: homepage, About, Toota category and Toota details, in English/Urdu, light/dark, at **390, 1440 and 1920px**. It verifies image decoding, original portrait paths through existing leadership regressions, zero horizontal overflow, headline/header limits, header alignment, regular hero emphasis, reading-text size, desktop hero proportions/height, visible desktop CTAs and a balanced single-product category card.

Evidence is saved locally under `.local-test-db/storefront-correction/` (ignored by Git), using names such as `home-en-light-1440.png`, `about-en-light-1920.png`, `category-en-light-1440.png` and `product-ur-dark-390.png`. Screenshots are reviewed visually in addition to the automated measurements.

Manual review included English homepage at 1440/1920/390px; About at 1440/1920/390px; desktop and mobile category/detail layouts; and Urdu dark homepage, About, category and details. Reviews checked heading wrapping, image crops, portrait framing, text hierarchy, header alignment and unused space. The sparse category layout and overly prominent footer invitation were corrected during that review. Original leadership-image decoding and English/Urdu content checks passed in the full regression suite.

## Limits and remaining configuration

Live business data was left untouched. The visual matrix deliberately uses unpriced preview listings; the unavailable state is genuine to that isolated preview and is not presented as orderable stock. Configured quantity/cart calculations are covered by the unit regressions. Database integration tests were not rerun for this presentation-only correction, and no claim is made that they were.

Existing production storage/business configuration requirements from prior work remain unchanged. Nothing was pushed to GitHub or deployed.

No remaining issue was found within this visual-correction scope. The existing local `/en`, `/en/about` and `/ur/about` routes returned HTTP 200. The development site remains available at `http://localhost:3000`.
