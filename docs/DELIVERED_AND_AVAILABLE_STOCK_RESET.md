# Delivered orders and safe available-stock reset

## Scope and confirmed causes

Delivered already existed in the enum, but the application and PostgreSQL transition guard both required Confirmed → Packed → Shipped → Delivered. There was no dedicated delivery timestamp. The owner-facing flow now supports Pending → Confirmed → Delivered, with an explicit delivery confirmation showing the order details. Existing intermediate states and cancellation/rejection rules remain supported by the service.

The previous reset guard rejected every reservation. In this schema `ProductVariant.stockBags` means **available** bags, while `reservedBags` is separate. Physical stock equals available plus reserved. Consequently, clearing available bags does not require clearing an order's committed stock.

Read-only inspection of `MJ-08A71BB6E91FB5FA0D69` confirmed a genuine allocation: Kainat Kacha 25 kg has 268 available and 1 reserved, with 269 physical in the ledger. The confirmed order has not dispatched or released stock. The pending expiry does not expire a confirmed allocation. A wider read-only check found zero reservation-balance mismatches and no unresolved delivered/cancelled allocations; no stale business reservations needed repair.

## Implemented behavior

- Mark as Delivered authenticates the owner, requires confirmation and the expected source status, and uses the existing serializable transaction and order lock. It stores `deliveredAt`, updates history/audit, and refreshes admin/storefront views.
- Direct delivery finalizes the existing reservation: reserved bags decrease and a physical DISPATCH ledger movement is appended. Available stock is not deducted again. Delivery after an existing dispatch does not create another dispatch. Duplicate delivery requests preserve the original timestamp and produce no duplicate deductions/events. Payments remain separate.
- Reset Stock opens for configured 25/50 kg variants, including zero balances. When reservations exist, the compact modal shows the reserved quantity and related order references and offers Reset Available Stock after the existing two confirmations and exact `RESET` text.
- Before each review/final reset, active order quantities must match the variant's reserved balance. Unexplained/orphan allocations remain blocked for reconciliation. Changed stock requires another review. The transaction clears only `stockBags`, leaves `reservedBags` unchanged, and appends a physical adjustment for only the removed available quantity.
- The audit includes owner, date, previous/new available and physical quantities, preserved reservations and the two confirmations. Idempotent replays cannot clear newly received stock.
- Edit Stock retains its previous reservation safeguards. Stock In/Out, prices, cart/checkout and WhatsApp implementation were not changed. The existing shared four-column table definitions remain in place and are covered by browser geometry checks.

For the real Kainat Kacha example, an owner-authorized available reset would change available 268 → 0 and physical 269 → 1 while retaining the reserved bag and confirmed order. This example was verified using isolated fixtures, **not executed against the business inventory**.

## Exact files changed

Production:

- `prisma/schema.prisma`
- `prisma/migrations/20261102120000_order_delivery_timestamp/migration.sql`
- `src/lib/workflow.ts`
- `src/lib/inventory-clear-token.ts`
- `src/lib/inventory-clear.ts`
- `src/services/order-management.ts`
- `src/services/inventory-clear.ts`
- `src/services/admin-readiness.ts`
- `src/app/admin/actions.ts`
- `src/app/admin/(protected)/orders/[id]/page.tsx`
- `src/components/admin/pending-order-actions.tsx`
- `src/components/admin/product-stock-controls.tsx`
- `messages/admin.en.json`
- `messages/admin.ur.json`

Verification:

- `tests/integration/inventory-clear.ts`
- `tests/integration/confirmed-reset-reservation.ts`
- `tests/unit/order-decision-action.test.ts`
- `tests/admin-e2e/order-decisions.spec.ts`
- `tests/admin-e2e/inventory-clear.spec.ts`
- `tests/admin-e2e/inventory-two-issues.spec.ts`
- This report.

## Database setup and owner actions

The additive local migration was applied using `npx.cmd prisma migrate deploy`. It adds nullable `deliveredAt` and updates the existing state guard, retaining financial immutability and payment/owner checks. It does not backfill invented dates, alter order statuses, reset stock or erase history. `npm.cmd run admin:check` reports READY; Prisma validation passes.

Only mark a real order delivered when delivery actually occurred. No status change is needed merely to clear its unreserved available stock. If an already running development server retains an old generated client, restart that server before using the new action.

## Verification

Final executed checks:

- `npm.cmd run test -- --maxWorkers=2`: 264 tests passed across 30 files.
- `npm.cmd run lint`: passed.
- `npx.cmd tsc --noEmit`: passed; the final production build also passed its TypeScript phase.
- `npm.cmd run db:validate`: passed.
- `npm.cmd run build`: passed. Two existing broad backup-path tracing warnings remain in `inventory-reset.ts`; that unrelated module was not changed.
- `npm.cmd run test:database -- --browser order-decisions.spec.ts inventory-clear.spec.ts inventory-two-issues.spec.ts inventory-financials.spec.ts simple-shop.spec.ts whatsapp-order.spec.ts categories-navigation.spec.ts --output .local-test-db/delivered-reset-final`: 113 PostgreSQL integration checks and all 13 Playwright scenarios passed against the final production build.
- `npm.cmd run admin:check`: READY after the additive local migration.
- Read-only business-data checksums confirmed preservation of the reviewed pre-existing product, order, stock, financial and owner records across the migration. Reservation consistency check: zero balance mismatches, zero unresolved terminal-order allocations.

Browser acceptance covers desktop English/mobile Urdu reset-dialog geometry and table alignment, opening zero-stock variants, two confirmations/exact text, a committed-stock-only variant remaining visible, available-only reset followed by delivery, both bag sizes, confirmation cancellation, timestamps, refreshed order list, and anonymous mutation rejection. Existing optional financial fields, category navigation, product/cart/checkout and multi-item WhatsApp ordering passed. WhatsApp scenarios cover both languages on desktop and mobile.

The initial acceptance run caught a stale compiled message because source edits overlapped the first build. The application was rebuilt from final files and the complete 13-scenario acceptance run passed. No assertion was weakened to accept the stale bundle.

Private final artifacts are under `.local-test-db/delivered-reset-final/`. Representative screenshots copied to `.local-test-db/delivered-reset-evidence/`:

- `compact-blocked-reset-en.png` and `compact-blocked-reset-ur.png`: the revised available-stock reset review, using the prior test artifact filename.
- `delivery-confirm-en.png` and `delivery-confirm-ur.png`: delivery confirmation with order details.

All test writes used isolated fixtures and credentials. No genuine order was delivered, cancelled or reset during verification. No unresolved implementation blockers remain. No push or deployment was performed.
