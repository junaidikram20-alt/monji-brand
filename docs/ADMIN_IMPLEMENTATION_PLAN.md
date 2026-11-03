# Owner dashboard, payments and orders

This is the execution plan for the owner's assigned admin/payment phase, supplementing the existing project brief.

1. Extend the existing schema additively for manual payment accounts, unverified claims, append-only payment/status history, explicit confirmations, reservation expiry, tracking tokens, uploads and persistent notifications/outbox records. Preserve historical order prices and existing COD orders.
2. Mount restricted Better Auth login/session/logout handlers; add controlled local owner provisioning, generic login errors, shared rate limiting, server-side owner checks on every mutation and a distinct bilingual admin shell.
3. Add category/product/variant/image/stock management. Use authenticated, type/size-validated S3-compatible storage; keep receipts private and product images on configured persistent public storage. No credentials or banking secrets in client forms.
4. Add configurable Bank Transfer/JazzCash/Easypaisa accounts (disabled until configured), guest order submission and secure tracking/payment-claim submission. A screenshot/reference is only an unverified claim.
5. Add independently audited payment verification, partial-payment ledger, global duplicate-reference protection and an explicit order state machine. Confirmation requires sufficient verified funds and a valid reservation and is a separate owner action. Cancellation/expiry releases stock once; rejected claims alone do not release stock or confirm orders.
6. Add owner/customer in-app notifications, unread counters and optional provider-backed owner email outbox with leases, retry backoff and idempotent sending. Provider acceptance is not proof of delivery.
7. Run schema/migration checks, unit/component tests, PostgreSQL integration tests where a disposable local database is available, browser checks, lint, typecheck and build. Record actual results and external configuration gaps. No push, deployment or production data changes.

Defaults: new manual methods and owner email alerts are disabled. Pending unpaid reservations expire after 24 hours; verified funds require owner resolution rather than automatic expiry. Scheduled cleanup needs a configured authenticated job runner. Existing COD records remain readable but new checkout uses configured manual methods.

## Assigned extension: private admin and no-code publishing

1. Inspect existing authentication, route boundaries, image authorization, catalog editors and payment state machine; retain the approved stack and workflows.
2. Add optional public/admin hostname routing, host-only cookies and repeat host checks inside server authorization. Fail closed for partial/invalid host configuration and unknown hosts.
3. Add Better Auth authenticator MFA and single-use recovery codes. Require enrollment in production, revoke password-only sessions on enrollment, and require server-recorded second-factor assurance for enrolled owners. Keep signup, invitations, role/profile changes and MFA downgrade endpoints closed.
4. Validate Cloudflare Access signed JWTs at the origin when enabled, in addition to application owner authorization. Document HTTPS, origin restrictions, policy and migration setup without buying/configuring domains or deploying.
5. Add database tables and bilingual no-code editors for approved business locations, contact information, website copy and hero/story/about images. Preserve existing product/category/variant/gallery/inventory/payment editors. Audit mutations and render database changes on customer requests.
6. Verify anonymous/unauthorized access, privilege revocation, session expiry, MFA/recovery, signed access tokens, host isolation, content publishing, catalog edits and order/payment confirmation with unit, isolated PostgreSQL and browser tests. Run lint, typecheck and build; report external integration limitations.
