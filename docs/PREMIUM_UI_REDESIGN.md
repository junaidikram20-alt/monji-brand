# Monji Brand storefront redesign

## Focused execution plan

1. Inspect the existing Next.js storefront, approved stack, public design tokens, localization, media assets, cart/quantity contracts and running local server.
2. Audit only local media. Preserve originals, retain the text wordmark when no official logo exists, and clearly disclose illustrative rice imagery and absent real packaging photographs.
3. Apply customer-only forest green, warm ivory, champagne and charcoal design tokens with existing Cormorant Garamond, Inter and Noto Nastaliq Urdu. Leave owner styles, database records, authentication, payment and order services unchanged.
4. Refine header/active navigation, mobile drawer, approved homepage hero, dynamic category and product cards, product gallery/purchasing controls, existing informational pages, cart/checkout presentation and compact business footer.
5. Verify responsive layouts at 360, 390, 768, 1024 and 1440 pixels in English/Urdu and both themes. Exercise keyboard/mobile navigation, real quantities, variant photos/prices, cart, checkout, tracking, authentication and payment confirmation using the existing tests and isolated database fixtures.
6. Record actual checks, image connections, changed files and outstanding asset/configuration gaps. Do not push, publish or change production data.

## Asset findings

The requested `public/images/hero/`, `categories/`, `banners/` and `branding/` directories do not exist. No official logo asset exists. `public/images/products/` contains documentation but no real packaging photos.

The redesign uses the existing local editorial rice images without copying, overwriting or generating image files:

- `public/images/rice-hero.png`: homepage hero (1536 × 1024).
- `public/images/rice-toota.png`: Toota category/editorial listing.
- `public/images/rice-kacha.png`: Kainat Kacha category and default About photo.
- `public/images/rice-steam.png`: Kainat Steam category and homepage story.
- `public/images/rice-adwar.png`: Adwar category/editorial listing.
- Existing supplied leadership images remain at `public/images/team/usama-qasam.png` and `raheel-rajpot.png`.

Database-managed website and product images retain precedence. Existing five rice photographs are documented illustrative assets, not verified packaging or evidence of quality/sourcing. Product image badges and the footer preserve this distinction. New database categories continue to render dynamically; the initial four are not a fixed application limit.

The approved text wordmark is retained with the exact tagline “Have a rice day.” No official logo or wheat emblem is invented.

## Local server

Inspection found an existing Monji `next dev` process listening on port 3000. The duplicate-server message results from trying to launch another dev server for this checkout. Reuse `http://localhost:3000`; no unrelated process or security setting is changed. Production browser tests use their existing separate loopback server on port 3100.

## Pages and components improved

- Homepage: approved “Premium Rice for Every Table.” headline and introduction, balanced rice photo, clear shop/category actions, compact packaging/language benefits, framed dynamic categories, refined story panel and compact collection call to action.
- Shared header: text identity/tagline, active navigation, order tracking, cart count, existing locale/theme controls and a mobile drawer with Escape, outside dismissal, focus containment and scroll restoration.
- Catalog/category pages: framed cards, readable packaging and prices, real availability, configured savings badges, image disclosures and a clearer filter panel. Product links still lead to the existing selection flow.
- Product details: large uncropped gallery treatment, matching variant photos, purchase panel, clear original/discount/final amounts, existing stock/quantity constraints and cart action.
- About and Contact: refined shared headings, story, leadership spacing, contact cards and business locations. Approved leadership descriptions and photographs are retained.
- Cart, checkout, order and tracking pages: the shared brand system, readable fields, price summaries, consistent panels and responsive layouts. Purchase/payment services and stored snapshots are unchanged.
- Footer: forest-green four-column desktop layout, compact responsive groups, approved tagline, quick links, clickable phone/email, dynamic business locations, dynamic copyright year and illustrative-photo disclosure.

## Fonts and colors

Existing fonts are retained: Cormorant Garamond for English display headings/wordmark, Inter for body/UI, and Noto Nastaliq Urdu for Urdu content. Urdu headings, reading direction and line spacing remain explicit.

The customer stylesheet uses forest `#173B2D`, warm ivory `#FAF8F2`, champagne `#D5B77B`, and charcoal `#202923`. A darker readable gold is used for small text on light backgrounds, with champagne on dark surfaces. Dark mode has its own backgrounds, borders and text tokens. Styles are scoped to the customer `storefront` body, preserving the owner interface.

## Modified files

- `src/app/[locale]/layout.tsx`: customer stylesheet and scope.
- `src/app/[locale]/page.tsx`: hero composition and image labeling.
- `src/app/storefront.css` (new): customer design tokens and responsive presentation.
- `src/components/store/brand-mark.tsx` (new): shared wordmark/tagline.
- `src/components/store/header.tsx`: navigation and accessible mobile drawer.
- `src/components/store/footer.tsx`: compact dynamic business footer.
- `src/components/store/category-grid.tsx`: framed category content.
- `src/components/store/product-grid.tsx`: packaging, configured discounts, availability and disclosures.
- `src/components/store/price.tsx`: optional compact price presentation; calculation inputs are unchanged.
- `src/components/store/about-leadership.module.css`: controlled section spacing.
- `messages/store.en.json` and `messages/store.ur.json`: approved hero copy and localized navigation/footer/card labels.
- `tests/e2e/storefront.spec.ts`: expectations for the approved new headline.
- `tests/e2e/premium-redesign.spec.ts` (new): five-width, bilingual/theme/navigation and customer-page geometry checks.
- `tests/admin-e2e/workflow.spec.ts`: configured product/cart/checkout geometry and screenshots at all requested widths.
- `docs/PREMIUM_UI_REDESIGN.md` (new): plan, asset audit, changes and verification report.

No schema, production data, image originals, authentication, payment/order services, hosting settings or dependencies are changed by the redesign. Real business configuration remains controlled by the existing owner dashboard.

## Verification results

- `npm run lint`: passed.
- `npm test`: all 102 unit/component tests passed, including pricing, stock/quantity limits, variant images, localization and owner mutation authorization.
- `npm run typecheck`: passed, including the new responsive tests.
- `npm run build`: production build passed.
- `npx playwright test`: 24 public storefront scenarios passed; two duplicate mobile-project matrix runs were intentionally skipped because the same five-width matrix already runs once per language. The regular mobile/touch scenarios still run.
- Isolated database runner: all six existing migrations applied and all 26 transactional checks passed in a new local PostgreSQL cluster. No production database was contacted.
- Owner/customer browser suite: all five scenarios passed, including actual fixture-backed variant prices, discounts, direct quantities, variant images, cart/checkout, manual payment verification and explicit confirmation, private order access, MFA and session rejection. Configured product, cart and checkout layouts passed all five required widths. That purchasing scenario was rechecked successfully after the final checkout-field alignment correction.
- Existing development server: `http://localhost:3000/en` returned HTTP 200 with the new approved hero. It was reused rather than starting a duplicate development process.
- Expanded final responsive audit: English and Urdu matrices passed at all five requested widths for the homepage, shop, product details, About, Contact and tracking. Both themes, mobile drawer focus/escape behavior, theme persistence and footer contacts were checked. The two duplicate mobile-project matrix executions remain intentionally skipped; mobile-specific scenarios passed in the full suite.

All monetary amounts, discounts, accounts, stock and orders used by transactional/browser checks are test-only fixtures in isolated loopback databases. No real prices, discounts or availability were invented. Original public image files were not changed. Live DNS, hosting, external storage and provider setup remain outside this visual redesign.

## Outstanding items

- Supply the official rice-based Monji logo when available. The redesign retains the text wordmark and approved tagline.
- Supply verified product/packaging photos through the existing owner image tools. Current editorial images remain clearly disclosed.
- The requested hero/category/banner/branding asset folders are absent; the existing root-level editorial rice images are connected instead, without altering originals.
- Existing database, receiving-account, storage and provider configuration is still required for real ordering where not already supplied. This redesign creates no business data or deployment.

No unresolved failures remain in the executed checks. The application is available on the existing local development server. Nothing was pushed, synchronized to hosting or deployed.
