# Monji Brand

Monji Brand is a bilingual Pakistani rice storefront with a private owner dashboard, guest orders, manual payment review and secure customer tracking. The approved Next.js App Router/React/TypeScript/Tailwind/shadcn/Prisma/PostgreSQL stack is preserved, with next-intl, next-themes, React Hook Form/Zod, Vitest and Playwright.

The original brief remains `MONJI_BRAND_CODEX_ALL_IN_ONE.md`; later owner instructions authorize the storefront, business-detail and admin/payment work implemented here. No code has been pushed or deployed.

## Start locally

Use Node.js 24 LTS and npm. On Windows with restricted PowerShell scripts, use `npm.cmd`/`npx.cmd`; no execution-policy change is necessary.

```sh
npm ci
npm run db:generate
npm run dev
```

Visit `/en` or `/ur`. Without a configured database, the four approved rice varieties have clearly labeled, non-purchasable preview pages. No product prices, inventory, live orders, receiving accounts or delivery policies are invented.

For actual database features, copy `.env.example` to `.env.local`, supply a UTF-8 PostgreSQL `DATABASE_URL`, optional migration `DIRECT_URL`, strong `BETTER_AUTH_SECRET` and exact `BETTER_AUTH_URL`. Review the intended database before running:

```sh
npm run db:validate
npm run db:deploy
npm run db:seed
```

The optional idempotent seed creates only the four approved categories and disabled store settings, preserving existing edits. It creates no accounts, products, prices, stock, payment details or orders.

## Owner access and operations

Read [Owner operations](docs/OWNER_OPERATIONS.md) for controlled owner provisioning, storage, payment accounts, order confirmation, tracking, background jobs and email configuration. The implementation plan is [here](docs/ADMIN_IMPLEMENTATION_PLAN.md).

- `/admin/login`: private Better Auth owner login; no public registration. Provision through `npm run owner:provision` using local environment values, then remove the provisioning password.
- `/admin`: real-data dashboard, category/product/variant management, gallery uploads and replacement, stock adjustments with reasons, orders, payment reviews, notifications and settings.
- `/admin/content`: database-backed bilingual website copy, business contacts/locations, and homepage/About images.
- `/admin/security`: authenticator MFA enrollment, single-use recovery codes and recent audit activity. Production requires enrollment; enrolled owners always require a verified second-factor session.
- Optional separate public/admin host routing and Cloudflare Access JWT verification are documented in `docs/OWNER_OPERATIONS.md`. Example hostnames are configuration examples only; no domains are purchased or configured.
- Every protected page and every admin mutation authorizes the owner server-side. Sessions use HttpOnly cookies, production Secure cookies, expiry and logout. Login uses shared database rate limiting and CSRF/origin checks.
- Set separate persistent public-product and private-receipt S3-compatible buckets. Uploads are type/size checked and decoded before storage. No production uploads use ephemeral local disk.

## Payment and inventory policy

New checkout offers only configured, enabled Bank Transfer, JazzCash and Easypaisa methods. All stay disabled until real receiving details are entered; Easypaisa is disabled by default. Historical COD records remain readable.

Customer submissions create `PENDING` orders and `SUBMITTED_UNVERIFIED` claims. A screenshot or reference never verifies a payment. The owner independently checks the actual receiving account, records actual funds and review notes, then separately confirms the order. Full verified payment and a valid stock reservation are required for confirmation.

Money uses integer minor units or Prisma Decimals. Serializable transactions and conditional decrements prevent overselling. Duplicate order/claim submissions and duplicate verification references are guarded. Payment/order histories and purchase snapshots are append-only; old prices do not change when catalog prices are edited.

Pending unpaid reservations default to 24 hours. Scheduled maintenance expires and releases them once. Any verified funds require owner resolution; claim rejection alone does not cancel an order. Cancellation releases reserved stock once and preserves verified funds for separate refund handling. No refunds or real gateway integrations are simulated.

Customers keep a private tracking token and can use `/en/track` or `/ur/track`; an order number alone exposes no customer data. Tracking shows payment review, owner confirmation, packing, dispatch, delivery and cancellation.

Owner/customer notifications are durable and idempotent. Optional Resend owner emails require credentials, a verified sender and an enabled setting. Outbox leases/retries use stable provider keys. Provider acceptance is recorded separately from delivery. `POST /api/jobs` requires a strong `CRON_SECRET`; configure the job schedule externally.

## Business details and imagery

- Warburton Shop: Warburton, District Nankana Sahib, Punjab, Pakistan.
- Main Business Office: Gulistan Colony, Faisalabad, Punjab, Pakistan.
- Phone: `03024444264` (`tel:03024444264`). Email: `usamaqasim@gmail.com` (`mailto:usamaqasim@gmail.com`).

These owner-provided details appear on About, Contact and the footer in English/Urdu. No street address, postal code or opening hours were invented. Contact uses actionable phone/email links; no message-sending form is simulated.

The premium storefront retains forest green/ivory/champagne styling, editorial typography, responsive navigation, bilingual RTL, light/dark mode and reduced-motion support. Google Fonts must be reachable at build time; Next.js self-hosts the downloaded fonts.

Editorial rice imagery is AI-generated and explicitly illustrative. Asset paths/prompts are documented [here](public/images/README.md). The owner-referenced packaging photographs were absent; [temporary packaging mappings](public/images/products/README.md) explain the supported filenames. Actual configured database images override local variant fallbacks. Matching bag photos require supplied assets or authenticated dashboard uploads.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local Next.js server |
| `npm run build` | Generate Prisma client and production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and check TypeScript |
| `npm test` | Unit/component tests |
| `npm run test:e2e` | Build and run desktop/mobile storefront tests on port 3100 |
| `npm run test:database` | Fresh local PostgreSQL migration/transaction tests |
| `npm run test:owner` | Build plus isolated PostgreSQL and authenticated browser tests |
| `npm run owner:provision` | Controlled one-owner setup |
| `npm run db:generate` | Generate ignored Prisma client |
| `npm run db:validate` | Validate schema |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply committed migrations |
| `npm run db:seed` | Initialize approved categories and disabled settings |

Install Chromium once with `npx playwright install chromium`. The database test runner binds only to loopback, generates test-only credentials, creates a disposable workspace-local cluster and never connects to a remote database. Do not run test fixtures against real business data. The normal storefront suite expects the unconfigured development catalog; the owner suite uses its own isolated configured catalog.

## Validation and configuration limits

The current phase was checked on 27 October 2026. The delivery report in [Owner operations](docs/OWNER_OPERATIONS.md) lists actual validation and the main changed areas. Tests include unauthorized actions, unsafe uploads, exact totals, claims, partial funds, reused references, owner confirmation, concurrent stock, cancellation/expiry, immutable histories, notifications and retries, plus English/Urdu, themes and responsive UI.

The disposable PostgreSQL migrations and real transactional tests have run successfully. Your actual development/production database, owner credentials, receiving accounts, S3 policies, external mail delivery and scheduler still need configuration; no production data was changed. Storage and email tests use controlled providers and do not claim live upload or delivery.

ESLint 9 is retained because bundled Next.js import/React/accessibility plugins declare compatibility through that major. npm marks it deprecated; update when the plugin set supports ESLint 10. Build/test logs also contain harmless color-environment notices. Secrets, generated clients, local database clusters and test artifacts are ignored by Git.
