# Owner order confirmation and rejection

The existing Orders table now includes an Actions column with View Order on every row. The existing details route is reused. It displays the real reference, customer name/phone, call and WhatsApp contact links, city/address, Pakistan-local order date, saved product names, bag sizes, bag quantities, original unit prices, discounted line totals, delivery and order total. Confirmation time appears after confirmation. Unknown delivery costs retain their existing explicit pending-arrangement treatment.

Pending requests have Confirm Order and Reject Order buttons. Each opens a native accessible confirmation dialog; rejection accepts an optional reason. Cancel/Escape makes no request. Success appears on the details page, refreshes the current data and revalidates the Orders list. Existing later fulfillment actions remain.

## Status and stock safety

No new database status or migration is introduced. Rejection uses the established **CANCELLED** state and existing stock release workflow, saving `OWNER_REJECTED: <reason>` in `cancellationReason`. The owner list/details display **Rejected** for these records; other historical cancellations retain their existing label. Rejection time and owner are saved in existing status history/audit records.

The authenticated-owner Server Action requires explicit decision confirmation and uses a Pending-only expected status checked inside the existing serializable order-locking transaction. Concurrent Confirm/Reject requests have one winner; a stale pending decision cannot cancel a newly confirmed order. Repeated identical decisions are idempotent and preserve their original timestamps/events.

Confirmation stores `confirmedAt` and `confirmedById`, validates the live unexpired reservation and per-item reserved availability, and never deducts bags or creates a stock movement. It never creates a payment entry. Existing bank/wallet verification checks remain; ARRANGED customer requests can still be confirmed without collecting payment online.

Rejection releases only an active, undispatched, unreleased reservation through the existing guarded `releaseStock` service. It returns that order's bag counts from reserved to available exactly once. Invalid reservations fail and roll back instead of inventing stock. Existing products, standard prices, saved order amounts and history are preserved.

## Verification

- 242 unit tests passed, including contact/status presentation and the explicit-confirmation/optional-reason/authorization action checks.
- Production build, TypeScript and lint passed. The existing nonblocking development-backup tracing warning remains.
- All 95 PostgreSQL integration checks passed, including duplicate confirmation, one-time rejection release, conflicting concurrent decisions and nonowner/invalid-reservation protection. The existing additive migration and isolated reset/offline suites passed as well.
- The full browser run passed 14 of 15 scenarios, including both new English/desktop and Urdu/mobile order-decision cases, the existing shop, inventory, navigation and all four WhatsApp-ordering cases. The final recovery-code rejection assertion matched both the genuine login error and Next.js's empty route announcer. Its selector was narrowed to the actual paragraph alert, without changing authentication behavior or removing any security assertions. The focused security rerun then passed all 3 scenarios, including MFA/recovery-code reuse rejection, expired/revoked sessions, logout and owner privilege checks. All 15 unique browser scenarios have therefore passed across the full and focused runs; the initial selector failure is retained here for transparency.
- New browser checks cover View Order/list statuses, all customer details and prices, actual customer contact destinations, date/confirmation timestamp, Cancel at either decision, optional rejection reason, success messages, stock remaining unchanged on confirmation, one-time reservation release and an actual Server Action replay without owner cookies returning UNAUTHORIZED. Screenshots were visually inspected.
- Evidence is retained under `.local-test-db/order-decisions-final/`: `order-details-en.png`, `order-details-ur.png`, `order-confirm-dialog-en.png`, `order-confirm-dialog-ur.png`, `full-run-result.json` and the passing `security-rerun-result.json`.
- Tests use isolated PostgreSQL stock/orders and generated test-owner credentials. Read-only before/after checksums verified that real business records, inventory, prices, orders, payments, audit records and owner accounts remained unchanged.

## Changed files

- `src/app/admin/(protected)/orders/page.tsx`
- `src/app/admin/(protected)/orders/[id]/page.tsx`
- `src/components/admin/pending-order-actions.tsx` (new)
- `src/lib/admin-order.ts` (new)
- `src/app/admin/actions.ts` (order action only)
- `src/services/order-management.ts` (optional Pending precondition and reservation validation)
- `src/app/globals.css` (scoped order details/dialog styles)
- `messages/admin.en.json`, `messages/admin.ur.json`
- `tests/unit/admin-order.test.ts`, `tests/unit/order-decision-action.test.ts` (new)
- `tests/integration/order-decisions.ts` (new)
- `tests/integration/database.ts`
- `tests/admin-e2e/order-decisions.spec.ts` (new)
- `tests/admin-e2e/simple-shop.spec.ts` (existing scenario now accepts confirmation dialogs and Rejected label)
- `tests/admin-e2e/zz-security.spec.ts` (login-error selector excludes the route announcer)
- `playwright.admin.config.ts`
- `docs/OWNER_ORDER_DECISIONS.md` (this report)

The customer checkout/WhatsApp implementation and inventory forms were not changed. No database reset, Git push or hosting deployment was performed.
