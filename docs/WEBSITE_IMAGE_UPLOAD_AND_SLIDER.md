# Website image upload and homepage slider

## Changes and confirmed cause

The existing S3-compatible upload backend was already implemented, but Choose / Replace Image exposed only the existing-media grid. Uploading required finding a separate library form. Each existing image picker now exposes Upload New Image and Choose Existing Image. Upload New Image opens the native file picker, previews the selected file, collects bilingual alt text, and uploads/selects it for that slide or section. Removing an image detaches its reference; it does not delete the stored file.

The original Website Media Library upload remains available. Add Slide, individual image replacement/removal, slide deletion/reordering, bilingual optional headings/descriptions, CTA text/destination, settings, draft preview, Save Draft and Publish are retained. Uploads disable editing/publishing until they finish, and failures preserve the current selected/published image. Temporary browser preview URLs are revoked when replaced, cancelled, uploaded or unmounted.

The existing hero component now retains the current slide until a requested image is loaded, eagerly loads the next image, and crossfades with a subtle 3.5% cinematic zoom. Default autoplay remains five seconds; the existing owner duration/transition controls remain supported. Manual navigation resets the interval rather than permanently disabling autoplay. Hover, keyboard focus, explicit pause, background tabs and reduced motion pause automatic playback. Reduced motion disables zoom/transitions. Keyboard arrows, Home/End, Space and existing accessible arrow/dot controls are supported. Swipe distinguishes horizontal gestures from vertical scrolling and supports RTL.

Slides share a grid cell so the longest configured text reserves sufficient height for all slides. Backgrounds use object-fit cover without stretching, text retains safe padding above controls, and wrapped dots fit mobile widths. One image remains static; zero visible image slides use the existing homepage fallback. Timers and media/visibility listeners are cleaned up.

## Exact files modified

- `src/components/admin/website-image-picker.tsx` (new reusable picker)
- `src/components/admin/website-content-editor.tsx`
- `src/components/admin/website-content-editor.module.css`
- `src/lib/cms-labels.ts`
- `src/components/store/hero-slider.tsx`
- `src/components/store/hero-slider.module.css`
- `tests/unit/hero-slider.test.tsx`
- `tests/unit/website-cms.test.ts`
- `tests/admin-e2e/website-content.spec.ts`
- This report.

No schema, migration, authentication, product, inventory, order or checkout implementation changes are required.

## Persistent storage configuration

Website uploads continue using the existing S3 adapter, public bucket and isolated `website/` object prefix. The server validates byte signatures, MIME type, file size and decoded pixel limits, normalizes orientation and encodes WebP while preserving dimensions. Owner authorization and audit logging remain in the existing server action/service. No production upload fallback to temporary server files was added.

A presence-only local configuration check found `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_PUBLIC_BUCKET` absent. Therefore real website uploads require configuration before use. Enter the existing S3 settings privately in the project's ignored `.env` or deployment environment: the provider's access key, secret key, public bucket, appropriate region and endpoint/path-style settings where required. These settings are documented in `.env.example`. Do not share credentials in chat. Restart the running application after changing environment settings.

No storage credentials or bucket names were invented for the business environment, and no environment settings were changed. Storage tests use only the isolated loopback S3-protocol fixture; a live provider account was not tested.

## Verification

Executed checks:

- `npm.cmd run typecheck`: passed. The final build also passed TypeScript with the added tests.
- `npm.cmd run lint`: passed after correcting effect-state handling; targeted ESLint on all changed TypeScript/TSX components and tests also passed.
- `npm.cmd run test -- --maxWorkers=2`: 271 unit tests passed across 31 files.
- `npm.cmd run build`: passed on final source. Two existing backup-path tracing warnings remain in the unchanged `inventory-reset.ts` module.
- `npm.cmd run test:database -- --cms --browser website-content.spec.ts zz-security.spec.ts --output .local-test-db/website-upload-slider-browser`: 113 PostgreSQL integration checks and all four Playwright scenarios passed.
- Read-only before/after checksums confirmed that the reviewed real products, variants, images, categories, orders/items/history, stock movements, sales, payments and owner accounts were unchanged during this task.

The comprehensive CMS browser scenario opened the native file chooser via Upload New Image, verified a loaded local blob preview, uploaded JPG and WebP inline and PNG through the retained library form, and fetched the stored WebP bytes through the existing media route. It verified existing-image selection, replacement, removal without file deletion, adding/deleting/reordering slides, bilingual heading/description/CTA edits, draft privacy and owner-only preview, publish confirmation and cancellation, refresh persistence and two independent application-process restarts.

Slider checks verified five-second autoplay, hover/focus pause, arrows/dots, Arrow keys/Home/End, eager next-image loading, computed crossfade and object-fit, reduced-motion animation suppression, real mobile touch navigation in Urdu, no mobile horizontal overflow, and zero/one-slide states. Browser checks also covered the Urdu dark-mode editor. Unit checks separately verified readiness gating during a pause, timer cleanup, listener removal and static reduced-motion/single-slide behavior.

The other three browser scenarios verified anonymous admin rejection, disabled registration, invalid login and origin rejection, rate limiting, owner bilingual publishing, expired/revoked sessions and MFA bypass protection. No authentication implementation was changed.

Representative actual screenshots are copied to `.local-test-db/website-upload-slider-evidence/`:

- `cms-draft-preview-desktop.png`
- `cms-published-slider-desktop.png`
- `cms-slider-urdu-mobile.png`
- `cms-editor-urdu-mobile.png`

These screenshots use isolated test content. Flat-color upload fixtures are test images, not replacement business photography. Tests neither published genuine website content nor deleted genuine images. No push or deployment was performed. The only outstanding setup is configuring the owner's actual persistent S3 storage privately; live-provider uploads cannot be claimed verified while those settings are absent.
