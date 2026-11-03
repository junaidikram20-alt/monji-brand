# Owner operations and payment controls

The assigned owner/payment phase extends the existing storefront. No deployment or production database changes are performed by the implementation. The execution plan is in `ADMIN_IMPLEMENTATION_PLAN.md`.

## Separate private administration

Local development retains `/en`, `/ur` and `/admin` on one origin. A deployment can route two separately configured hostnames to this application. `www.monjibrand.com` and `admin.monjibrand.com` are examples only; neither ownership nor DNS configuration is assumed.

Set both `PUBLIC_SITE_ORIGIN` and `ADMIN_SITE_ORIGIN` to their exact HTTPS origins and set `BETTER_AUTH_URL` to the admin origin. Do not include paths. The public host rejects admin and authentication paths; the private host redirects `/` to `/admin` and customer GET requests to the public origin. Customer writes on the private host are rejected. Unknown hosts and incomplete hostname configuration fail closed. The reverse proxy must preserve the original Host header and terminate HTTPS securely. Do not add sibling origins to Next server-action or authentication trusted-origin allowlists. Application cookies remain host-only, HttpOnly, SameSite=Lax and Secure in production. The private receipt endpoint continues to permit the customer holding the matching private order token on the public origin.

Migration `202610270004_private_admin` adds authenticator, session assurance, business location, website content and image records. It converts the two approved location cards to editable records. Apply it only to an authorized database after reviewing SQL/backups; this task applies migrations only to disposable local test clusters.

Production requires MFA enrollment by default (`ADMIN_REQUIRE_MFA=true` can also rehearse locally). An unenrolled owner can open only account security after password login; privileged screens and mutations require enrollment. In Account security, enter the current password, add the displayed setup key to a trusted authenticator app, save recovery codes offline, and verify a six-digit code. Enrollment revokes every password-only session and requires a new login. Subsequent logins require password plus authenticator or a single-use recovery code; no trusted-device bypass is issued. Every enrolled owner's session needs server-recorded MFA verification even if the enrollment requirement is disabled. `ADMIN_REQUIRE_MFA=false` exists for development/isolated legacy-workflow tests and should not be used in production.

The owner can regenerate recovery codes with the current password from an authenticated MFA session. Previous codes become invalid. There is no public recovery, reset, registration, invitation, role editing or MFA-disable endpoint. If both the authenticator and recovery codes are lost, recovery requires a deliberate trusted database/operator procedure, including identity checks, session revocation and an audit record; no insecure web bypass is supplied. Protect stable authentication secrets and encrypted database backups. Account security shows the 50 latest audit records; secrets and recovery codes are not logged.

## Zero-trust deployment preparation

For Cloudflare Access, protect the **entire admin hostname** with an application policy restricted to the owner's identity and enforced identity-provider MFA. Configure `ADMIN_ACCESS_ENABLED=true`, `ADMIN_ACCESS_ISSUER=https://YOUR-TEAM.cloudflareaccess.com`, the application's audience tag in `ADMIN_ACCESS_AUDIENCE`, and the exact owner identity in `ADMIN_ACCESS_OWNER_EMAIL`. These values are supplied by the eventual deployment, not generated here.

Privileged requests and authentication APIs require `Cf-Access-Jwt-Assertion`. The origin verifies RS256 signatures against the issuer's HTTPS JWKS, issuer, audience, subject, expiry, issue time (maximum age 24 hours) and the configured owner's email. Configure Access sessions at 24 hours or less. An email header or unsigned JWT grants no access. Invalid/incomplete enabled Access configuration fails closed. This layer does not replace application password/MFA and current database owner checks. An equivalent provider requires a provider-specific JWT adapter with the same checks; this implementation supplies the Cloudflare adapter.

During an authorized deployment, use a tunnel, firewall or provider origin controls to prevent bypassing the edge, keep public/private host routing intact, and never cache admin/authentication responses. Handle the public host's authenticated job endpoint separately. The app repeats Access checks at privileged server boundaries. Live DNS, TLS, Access policies and production infrastructure are not configured or tested by this task. See the official [Cloudflare JWT validation guide](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) and [Better Auth two-factor documentation](https://www.better-auth.com/docs/plugins/2fa).

## No-code website and business management

Website & business edits phone/email, main contact address, bilingual location names/addresses, main-office selection, visibility and ordering. Updating the main contact address also updates the main location; changing the main location supplies the customer contact address. Locations can be hidden without losing their records. Configured records replace the default cards.

Expand a website copy item to edit both English and Urdu or restore its published default. Plain text only is supported; tags/braces are rejected, and interpolated commerce messages retain their variable contracts. Image forms replace homepage hero/story and About images, edit bilingual alt text, or restore the default. They use the same authenticated, validated persistent storage pipeline as product images. Configure S3 before uploading real files.

Changes are stored in PostgreSQL, audited, and rendered on subsequent storefront requests without code edits or rebuilds. An already open customer tab must refresh/navigate to see a change. Existing catalog, inventory, 25/50 kg variant, payment configuration and explicit payment/order confirmation controls remain in their original sections. No domain, storage provider, live payment account or live email service is provisioned by the editors.

## Configure and provision

1. Supply a development PostgreSQL `DATABASE_URL` (UTF-8), optional migration `DIRECT_URL`, strong random `BETTER_AUTH_SECRET` and the exact application origin in `BETTER_AUTH_URL`. Use `.env.local`, never committed credentials.
2. Run `npm run db:deploy` against the intended development database. The new migrations are additive and preserve historical COD orders and catalog data. Read the SQL before applying it to any existing database. Production migration requires separate authorization.
3. Run `npm run owner:provision` yourself in a private local terminal. Enter your chosen display name, email and a password of 16–128 characters at the hidden prompts, then confirm the password. Owner passwords are never read from environment files, printed or stored in plaintext. The script refuses to replace an existing owner. Use `npm run owner:password` with the current password for a later change; this revokes sessions while preserving MFA. Full first-time PostgreSQL/configuration steps are in [Admin login setup](ADMIN_LOGIN_SETUP.md). No public signup or password-reset endpoint is mounted.
4. Open `/admin/login`. The separate admin workspace supports English/Urdu, RTL and light/dark mode. Sessions expire after eight hours; login is rate limited in shared database storage. Every protected page and every admin mutation checks the owner on the server. Registration remains unavailable even through direct API requests.
5. Configure categories, bilingual products, 25/50 kg variants, unique SKUs, prices and available bags. Use reasoned stock adjustments; they are idempotent and recorded. Archive/hide records rather than deleting purchased products.

The production secret also derives recoverable private tracking tokens for idempotent order retries. Keep it stable and protect it; rotating it requires a deliberate tracking/session migration policy. Existing tracking token hashes continue to validate previously issued tokens.

## Persistent images

Configure an S3-compatible provider with the variables in `.env.example`:

- `S3_ENDPOINT` (optional for AWS), `S3_REGION`, `S3_FORCE_PATH_STYLE`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- Separate `S3_PUBLIC_BUCKET` and `S3_PRIVATE_BUCKET`. The application refuses identical bucket names. The provider policy must keep the receipt bucket private.
- `IMAGE_PUBLIC_BASE_URL` must be an HTTPS URL on `IMAGE_STORAGE_HOST`, serving the public product bucket.

The owner can upload/replace photos, assign them to 25/50 kg variants, set alt text, reorder the gallery, choose the primary image, mark temporary artwork and remove gallery entries. These changes use database records and need no code changes.

Uploads accept PNG/JPEG/WebP, up to 5 MB and 20 million pixels. The server checks the actual file signature and decodes/re-encodes to WebP, removing metadata and executable formats. Names use random identifiers. Receipts are never exposed as public URLs: `/api/receipts/[id]` authorizes the owner or the customer who possesses that order's private token, then streams the private object with no-store headers.

Replacing/removing a gallery entry does not delete old stored objects automatically. An upload that succeeds in storage but is followed by a database/network failure can also leave an unattached object. Configure provider lifecycle cleanup for unattached/retired objects after a suitable review period; no existing image objects are deleted by this task.

## Manual payment setup

In Settings, enter receiving details and bilingual instructions for Bank Transfer, JazzCash or Easypaisa. All methods stay disabled until configured and enabled; Easypaisa is disabled by default. No bank numbers, wallet numbers, PINs, banking passwords or gateway credentials are supplied by the implementation. Enter receiving account details only.

Set delivery cities, an explicit delivery charge (including zero only when intentionally free), reservation hours and the online-ordering switch. Customers can select only complete enabled payment methods. New checkout uses manual methods; historical COD records remain readable.

An order snapshots its item names, SKU, weights, bag quantities, prices, delivery charge and payment instructions. Changing products/accounts later cannot silently alter that purchase. The browser's total is only a consent check; authoritative totals and stock are recalculated on the server.

## Payment review and confirmation

1. Checkout commits an order as `PENDING`, reserves bags transactionally and creates persistent owner/customer notifications. The customer sees a submission acknowledgment, not a confirmation.
2. The customer supplies a reference, amount, date and optional private receipt. The claim is always `SUBMITTED_UNVERIFIED`. Receipts and transaction IDs are not treated as proof of receipt of funds.
3. In Payments, independently check the actual bank/wallet account. Record the actual amount, matching transaction reference and verification notes, and tick the independent-check declaration before marking verified. The owner may instead reject, flag a mismatch or request information.
4. A verified claim appends a ledger credit. Partial payments remain a balance due. References are normalized and globally unique per payment method in the verification ledger, so punctuation/case changes cannot credit the same reference twice. Duplicates are blocked and require investigation; no override silently moves money to another order.
5. Even full verified payment leaves the order pending. Open the order and explicitly choose **Confirm order**. The server and database check sufficient verified funds, owner identity and a valid reservation.
6. Fulfilment follows `PENDING → CONFIRMED → PACKED → SHIPPED → DELIVERED`. Cancellation is allowed before dispatch. Skipped/backward transitions are rejected. Confirmation/status events and payment reviews have append-only histories.

Payment credits/reviews and order-item snapshots cannot be edited/deleted through normal application operations. Corrections or refunds require a separately designed reconciliation process; this phase never initiates a refund or erases verified funds.

## Reservations and cancellation

`stockBags` means bags available for new orders. Order submission deducts them once as a reservation. Confirmation never deducts them a second time.

- Default unpaid reservation duration is 24 hours, configurable from 1–168 hours.
- Expired unpaid pending orders are cancelled by the maintenance job and stock is released once.
- Orders with any verified funds are not automatically expired; the owner must resolve them, extend the reservation or explicitly cancel. A past deadline must be extended before further verification/confirmation.
- Rejecting a payment claim alone does not cancel the order or release its reservation.
- Explicit cancellation releases reserved bags once and keeps all verified payment entries intact for separate refund handling.
- Delivered/dispatched orders cannot be cancelled through the pre-dispatch stock-release action.

## Customer tracking

The receipt page displays a private tracking token only to the authorized browser. Customers can later use `/en/track` or `/ur/track` with their order number and token. Tokens are submitted in a form and retained in HttpOnly cookies, not public URL query strings. Order numbers alone expose no personal information. Tracking shows payment review/verification, owner approval, dispatch, delivery, cancellation and persistent customer updates. Internal notes on verified payment reviews are not shown to customers; rejection/mismatch/information-request notes can be shown to explain the action.

## Notifications and optional owner email

Dashboard notifications are persisted in the same business transaction and use unique keys, so retries do not duplicate alerts. Unread counters link to the relevant order. Failed submission alerts do not fabricate an order row or invent an order link.

Optional email alerts target the approved business address `usamaqasim@gmail.com` using Resend. Supply `RESEND_API_KEY` and a verified `OWNER_EMAIL_FROM`, then enable owner email alerts in Settings. Existing notifications are not retroactively emailed.

Use Settings' maintenance action or schedule authenticated `POST /api/jobs` with `Authorization: Bearer <CRON_SECRET>` (at least 32 random characters). Configure the scheduler externally; no live schedule is created automatically. The job processes at most 100 expired reservations and 25 email attempts per run. Run periodically to drain larger backlogs.

The outbox uses leases, exponential backoff, a maximum of five attempts and a stable provider idempotency key. It stops retrying after 20 hours to stay inside the provider's idempotency retention window. `ACCEPTED` means the provider accepted the send request; it is not a delivery receipt. Failures remain visible. No email delivery has been claimed or live message sent during testing.

## Official gateways later

`src/payments/providers.ts` defines a modular interface for official provider adapters. No unofficial bank/wallet scraping, fake gateway callbacks or automatic confirmations exist. Future adapters must validate signatures, query official transaction status, compare amount/currency/order identity and deduplicate events. Provider verification must never bypass the separate owner-confirmation policy.

## Validation commands

- `npm test`: unit/component tests, including unauthorized mutations, unsafe uploads, payment state rules, localization and existing storefront behavior.
- `npm run test:database`: creates a fresh UTF-8 PostgreSQL cluster under ignored `.local-test-db/`, applies every migration and runs real transactional integration checks. It uses generated test-only credentials, binds to loopback and stops the cluster. Test directories are retained; automatic approval review blocked removal of older stopped test folders, so this task performs no further recursive cleanup.
- `npm run test:owner`: builds, runs the database checks and tests authenticated owner/customer browser flows against that isolated database.
- `npm run test:hosts`: after building, checks production host separation on a loopback server using example Host headers; it performs no DNS configuration or external requests.
- `npm run test:e2e`: existing desktop/mobile storefront suite with an unconfigured development catalog.
- `npm run lint`, `npm run typecheck`, `npm run build`.

The local database runner is testing-only. It never connects to or provisions a remote database. It does not create an operating-system user or service. S3 and Resend tests use controlled mocks; real storage permissions, bucket privacy, sender verification and live delivery require configured service credentials and a separate environment check.

## Main changed areas

- `prisma/schema.prisma`, the payment-method and owner-payment migrations: claims, ledgers, reservations, private tracking, notifications/outbox, uploads and database financial guards.
- `src/lib/auth.ts`, `src/app/api/auth`, `scripts/provision-owner.ts`, `src/lib/admin-context.ts`: restricted owner access.
- `src/app/admin`, `src/components/admin`, `src/services/catalog-admin.ts`: bilingual catalog/settings/dashboard controls and audit logging.
- `src/services/orders.ts`, `payments.ts`, `order-management.ts`, `transaction.ts`, `notifications.ts`, `email-outbox.ts`: business transactions, stock/payment policy and notifications.
- `src/app/actions`, `src/app/[locale]/order`, `track`, checkout/cart contracts and customer components: manual-method checkout, claims and secure tracking.
- `src/lib/image-storage.ts`, `src/app/api/receipts`, `src/app/api/jobs`, `src/payments/providers.ts`: authenticated storage, jobs and future-provider contract.
- `messages/admin.en.json`, `admin.ur.json`, shared styles/config/environment templates and test suites.

External configuration remains required before real use: PostgreSQL and migrations, controlled owner account provisioning, strong auth secrets/origin, real products/prices/stock/delivery rules, receiving accounts, separate S3 buckets/CDN, optional Resend credentials and a scheduled job runner. No production data was changed, and no code was pushed or deployed.

## Verified delivery results — 27 October 2026

The list below records the earlier owner/payment delivery. For the assigned private-admin extension, the final verification adds:

- 84 passing unit/component tests, including all 17 owner mutations, fresh owner privilege checks, expired/revoked sessions, MFA enrollment restrictions, verified-session requirements, host isolation and valid/invalid signed zero-trust JWTs.
- All five additive migrations applied to isolated UTF-8 PostgreSQL; 21 transactional integration checks passed, including persisted bilingual content/contact/location changes, audit records, unsafe content rejection and unauthorized website edits.
- Four owner/customer browser scenarios passed, including the original complete checkout/payment/confirmation flow and the added live bilingual publishing, business-address reflection, role revocation, expiry, MFA enrollment, invalid-code rejection, old-session invalidation, authenticator login, single-use recovery and rejection of role editing/invitations/MFA downgrade.
- All 18 existing desktop/mobile storefront scenarios passed, preserving English/Urdu, RTL, light/dark mode, catalog selection, cart behavior and responsive navigation.
- 13 production hostname checks passed on loopback, including private-route rejection on the public host, unknown-host rejection, private-to-public routing, query preservation and redirect destination confinement.
- Typecheck, lint, schema validation and production build passed. Production dependency audit found zero vulnerabilities.

Tests use local fixtures only. Live Cloudflare policies, DNS/TLS, S3 permissions/uploads and email delivery remain deployment/environment checks. No production database, Git remote or deployment was changed.

### Earlier owner/payment phase

- Prisma validation/client generation, TypeScript, lint and production build passed.
- 71 unit/component tests passed, including a server-authorization check for every owner mutation, image validation/private storage behavior, translation coverage and existing storefront calculations/selections.
- All four migrations applied successfully to fresh local PostgreSQL clusters. 19 real integration checks passed: exact totals, duplicate orders/claims, independent review, partial payments, reused references, separate owner confirmation, concurrent last-bag stock, cancellation/expiry, immutable financial history, catalog/image relations, fulfilment transitions and email retry idempotence.
- 18 existing desktop/mobile storefront browser checks passed.
- Three owner/customer browser scenarios passed: anonymous access and registration rejection, cross-site login rejection, real owner login/catalog creation, guest checkout/claim submission, blocked unpaid confirmation, independent verification, explicit confirmation, private-token recovery, notification read counters, Urdu/RTL/dark mobile rendering, logout and shared login throttling.
- Owner dashboard and Urdu/mobile screenshots were visually reviewed. Fixtures are visibly test-only and exist only in ignored local test clusters.
- npm audit reported zero vulnerabilities. S3 provider permissions and real Resend sending/delivery have not been exercised with live credentials.
- Automatic approval review rejected recursive removal of stopped test folders with the stated reason “blocked by policy.” The ignored folders were retained, and no alternate deletion path was attempted.
