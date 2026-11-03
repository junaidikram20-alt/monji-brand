# Website Content Manager and Automatic Hero Slider

Implemented in the existing Next.js / next-intl / Prisma / PostgreSQL application. Product management, inventory forms/reset, cart, order decisions, payment records and WhatsApp ordering logic are unchanged.

## Owner workflow

Open **Website Content** in the primary owner navigation: `/admin/website-content`.

The four tabs are Homepage, About Us, Contact and Other Website Sections. Each shows its published images first, followed by its editable draft. Existing homepage hero/story imagery, actual collection-card images, About Us imagery and the two original leadership portraits are referenced from the current website. Existing database copy and website-image overrides are carried forward on the first owner visit. Initialization is idempotent. Contact honestly starts without a banner when none exists. Collection images are identified by actual database category ID/name; new categories retain their existing fallback artwork until the owner replaces it. Repeated imports preserve owner choices and intentional removals.

Edit English/Urdu fields, choose existing media or upload an image, reorder slides/gallery images, and save a draft. **Preview Draft** saves the active page's draft and opens the actual storefront renderer in an authenticated preview. **Publish Changes** separately asks for confirmation and publishes only the selected page. Restore Previous and Restore Defaults prepare a draft; neither silently publishes.

Business contact/address management remains at `/admin/content`, linked from Contact. Its existing business-location forms and save behavior are preserved. The previous immediate-publish image/text forms are replaced by the new editor to avoid competing content sources. Shared storefront labels remain in Other Website Sections. Product images remain in Products.

## Routes and persistence

| Route | Purpose |
| --- | --- |
| `/admin/website-content` | Owner-only page editor and media library |
| `/admin/website-content/preview/en/home` | Private English homepage draft preview |
| `/admin/website-content/preview/ur/about` | Private Urdu About Us draft preview |
| `/admin/website-content/preview/{en\|ur}/{home\|about\|contact\|other}` | Supported preview combinations; Other previews shared homepage/header/footer content |
| `/api/website-media/{id}` | Read-only image delivery from configured S3 storage |

Additive migration `202611010001_website_content_manager` creates only:

- `WebsitePage`: validated JSON draft, published and previous published documents; revision number, timestamps and page identity. Slides use ordered arrays with unique identifiers, avoiding duplicate display-order numbers.
- `WebsiteMedia`: separate non-product image references, storage key, original filename, measured dimensions, byte size, bilingual alt text and deletion tombstone.

The migration was applied to the existing local database. No business tables or records were reset. Future deployment environments need the usual `npm.cmd run db:deploy` before serving the updated application.

Every CMS mutation validates the current owner session and server-side inputs. Database transactions recheck owner privileges, serialize page/media changes and reject stale revisions. AuditLog records owner identity and timestamps. Public pages read published documents only; cache invalidation follows publishing. The proxy strips client-supplied preview headers and sets the private preview marker only on the owner preview route. Preview data requires owner authentication, including MFA/host-boundary checks already present in the application. No public preview token or draft endpoint is introduced.

## Slider

The homepage uses the existing rice image with a wide cinematic crop, restrained dark overlay, editorial typography and forest/champagne controls. It retains the homepage sections below the hero.

Two or more visible slides autoplay every five seconds by default. One slide is static; zero slides render a clean text fallback. Settings cover autoplay, duration, fade/slide, transition speed, arrows, dots, hover pause and mobile swipe. Keyboard focus pauses playback; navigation pauses until explicitly resumed. Reduced-motion users get static/manual transitions. Both locales, RTL and themes remain supported.

## Persistent storage setup

New website uploads always use the existing S3-compatible infrastructure, under a separate `website/` key prefix. There is no temporary local-upload fallback. Original bundled website files remain referenced in place. Product/receipt storage logic is unchanged.

Configure these existing variables privately in your environment file or deployment secret settings:

| Variable | Requirement |
| --- | --- |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Credentials permitted to read, write and delete the website prefix |
| `S3_PUBLIC_BUCKET` | Bucket for website image objects |
| `S3_REGION` | Provider region, or provider-supported setting |
| `S3_ENDPOINT` | Custom endpoint when using an S3-compatible provider |
| `S3_FORCE_PATH_STYLE` | Enable only if the provider requires it |
| `IMAGE_UPLOAD_MAX_BYTES` | Existing limit; default 5 MiB |

CMS images are delivered through the same-origin image route; CMS uploads do not need a new public image hostname. Existing receipt-bucket privacy requirements remain unchanged. Do not share storage credentials or database passwords in chat. No new authentication secret is required.

The real local S3 credentials/bucket were **not configured** during implementation. Upload behavior was tested against an isolated loopback S3-protocol fixture using generated test credentials. A real provider upload still needs verification after you configure your own storage account.

Uploads validate file length, MIME signature and actual image decoding, restrict decoded pixels, remove metadata through WebP re-encoding and preserve aspect ratio. Only JPEG, PNG and WebP are accepted. Missing media references and unsafe button routes are rejected. Failed saves do not overwrite published documents.

Removing an image from a page changes its draft first. Permanent deletion is allowed only for managed uploads with no references in any draft, published page, retained previous version or legacy website-image slot. Bundled originals can be removed from sections but are not erased from the repository. A tombstone prevents concurrent reuse; unsuccessful object deletion can be retried.

## Verification

Verification commands and final results are recorded below after the acceptance run completes.

The isolated browser scenario covers current image visibility, measured S3 uploads and image delivery, gallery additions/removal/reordering, Contact imagery, slide additions/reordering, private preview, publish confirmation/cancel, draft privacy including a forged public preview header, protected media deletion, five-second autoplay, hover/focus pauses, arrows/dots, actual mobile touch input, reduced motion, empty/static heroes, English/Urdu, dark mode, application-process restarts, unused-object deletion and anonymous action replay. It uses no real business data or real storage credentials.

Read-only before/after checksums verify that existing local products, variants, images, categories, inventory ledger, customer orders, sales, payments and owner accounts are unchanged. `admin:check` reports READY after the additive migration.

## Changed files

- `.env.example`; `eslint.config.mjs` (ignore existing generated `.next-reset-ui` output during lint).
- `prisma/schema.prisma`; `prisma/migrations/202611010001_website_content_manager/migration.sql`.
- `src/lib/cms.ts`; `src/lib/cms-labels.ts`; `src/lib/website-content.ts`; `src/lib/website-media-storage.ts`.
- `src/services/website-cms.ts`; `src/services/admin-readiness.ts` (required-migration list alignment).
- `src/proxy.ts` (scoped preview marker and spoof-header removal).
- `src/app/admin/(protected)/website-content/page.tsx`; `src/app/admin/website-content-actions.ts`; `src/app/admin/website-content/preview/[locale]/[page]/page.tsx`.
- `src/app/api/website-media/[id]/route.ts`.
- `src/app/admin/(protected)/layout.tsx`; `src/components/admin/navigation.tsx`; `src/app/admin/(protected)/content/page.tsx`.
- `src/components/admin/website-content-editor.tsx`; `src/components/admin/website-content-editor.module.css`.
- `src/components/store/hero-slider.tsx`; `src/components/store/hero-slider.module.css`; `src/components/store/about-leadership.tsx`; `src/components/store/website-image.tsx`; `src/components/store/category-grid.tsx` (non-product collection artwork only).
- `src/app/[locale]/page.tsx`; `src/app/[locale]/about/page.tsx`; `src/app/[locale]/contact/page.tsx`; `src/app/storefront.css`.
- `scripts/database-test-runner.ts`; `playwright.admin.config.ts`; `tests/fixtures/website-s3.ts`.
- `tests/unit/website-cms.test.ts`; `tests/unit/website-image.test.tsx`; `tests/integration/website-cms.ts`; `tests/integration/database.ts`; `tests/admin-e2e/website-content.spec.ts`; `tests/admin-e2e/zz-security.spec.ts` (existing publication regression adapted to the draft/publish editor).
- This report. Private verification scripts/evidence stay under the existing Git-ignored `.local-test-db/` directory.

No push or deployment was performed.
