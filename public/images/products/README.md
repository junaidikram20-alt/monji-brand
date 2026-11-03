# Temporary product imagery

The owner-referenced packaging images were not present when this update began. No packaging artwork has been generated or substituted for them.

Place supplied assets here with explicit variety and weight filenames, for example `toota-25kg.png`, `toota-50kg.png`, `kainat-kacha-25kg.webp`, `kainat-steam-50kg.jpg`, or `adwar/25kg.png`. Both 25/50 kg and PNG/JPG/JPEG/WebP/AVIF are supported. Optional gallery suffixes are supported, e.g. `toota-25kg-2.png`. Matching is case-insensitive and accepts spaces/underscores as separators. Ambiguous filenames are ignored instead of guessing. Actual files must be supplied before their mappings can be visually verified.

Files in this directory are always labeled temporary and illustrative. They are not verified product packaging. The current generic rice fallback is also labeled; it does not represent a specific bag size.

Future admin-managed images use `ProductImage` database records with optional `variantId`, localized alt text, `isIllustrative`, ordering and primary-image metadata. Assignments must point to a variant of the same product. Database-assigned variant images take priority over temporary local assets. They can use persistent object storage on the configured HTTPS image host; replacing them requires no source-code edits. Secure authenticated uploads and the admin UI remain a future task.
