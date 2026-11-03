# Reset All Inventory

The existing Inventory Dashboard has one separated **Inventory Danger Zone** below stock history, containing **Reset All Inventory**. The table, per-row actions, Stock In/Stock Out forms, optional payment fields and product management are unchanged.

## Owner workflow

1. Click Reset All Inventory. The first dialog explains that every existing 25 kg/50 kg balance will become zero. It shows the actual database name, server/port, development/test classification, affected variant count and physical bags. Active order references link to their existing owner details pages. Reserved variants are listed with their product, size and reserved count. Blockers must be resolved explicitly; the reset never cancels orders.
2. Continue creates a timestamped private PostgreSQL custom-format backup. The backup is restored into an isolated PostgreSQL cluster on another port and every public table's count/checksum is compared. Failed backups or mismatches block the workflow. The first dialog remains pending during verification; stock is unchanged.
3. Only after a verified backup does the second dialog appear, with the backup SHA-256 and verified table count. The owner must type exactly `RESET ALL INVENTORY`. Cancel at either dialog changes no inventory.
4. The final owner-authorized serializable transaction locks the variants, checks the exact database identity, live blockers and inventory snapshot again, and checks the unchanged backup hash. Each reviewed variant receives a stock adjustment to zero, with date, owner and previous/new quantities. Audit metadata links the backup and records totals. Existing products, variants, prices, images, categories, financial records and history remain.
5. The page refreshes. All variants remain in Stock In. New stock can be added normally without creating duplicate variants. Retrying a completed reset cannot clear bags received afterward.

Both confirmations are enforced server-side using signed owner-bound, expiring tokens. The second proof includes the verified backup identity/hash and original operation ID. Skipping the first step, forging a second-stage token, wrong text, a stale snapshot, wrong database or failed backup cannot reset stock. The former `/admin/inventory/reset` form now redirects to this Danger Zone in development; its old plaintext confirmation cannot bypass the new workflow.

## Explicit development/testing configuration

The feature is **always unavailable when NODE_ENV is production**, even if reset/test flags are set. It is disabled by default. Private `.env` files have not been changed, and real inventory has not been reset.

Only for the database explicitly identified as development/testing, set the existing local flags and restart the existing development server:

```powershell
$env:MONJI_ENABLE_TEST_RESET='true'
$env:MONJI_RESET_TARGET='<exact development/testing database name>'
npm.cmd run dev
```

Preserve every character of the database name, including any trailing spaces. The actual name/server/count must still match the first dialog. Do not start a second owner development server. Remove the enable flag after one-off testing if the feature is no longer needed. Production reconciliation requires a separate approved workflow and cannot be enabled by these flags.

PostgreSQL 18 `pg_dump`/`pg_restore` must be installed. Existing `POSTGRES_BIN` can point to their directory if it differs from `C:/Program Files/PostgreSQL/18/bin`. Backups and verification plans are private, Git-ignored files under `.local-test-db/inventory-backups/`, restricted to the Windows account. No passwords, authentication secrets or credential-bearing connection URLs are printed. App-created plans have unique identities and do not overwrite the standalone preparation command's existing `reset-plan.json`.

## Verification

- 250 unit tests passed. New cases cover production denial with all flags enabled, missing configuration, owner/stage-bound tokens, expiry/forgery, wrong database, missing first confirmation and failed backup preventing mutation.
- The dedicated development-mode browser case passed against `monji_reset_ui` in an isolated PostgreSQL cluster. It created **two genuine backups**, restored each and matched **all 33 public tables**. It tested blocking order/reservation links, cancellation at both steps, exact phrase, all eight balances becoming zero, preserved products/images/categories/order/sale/payment/history, per-variant ledger adjustments, adding seven fresh bags, unchanged variant count, replay without re-clearing those bags, anonymous rejection, and Urdu/mobile layout.
- An initial development test timed out while the login request was still compiling, with its button showing “Please wait”. Only the dedicated development-test waits were adjusted; authentication and application transaction timeouts were unchanged. The full case then passed.
- The production build, TypeScript, lint and all 95 PostgreSQL integration checks passed. All 15 existing production-mode browser scenarios passed, including the explicit production-disabled button assertion, stock forms, row clearing, order decisions, English/Urdu desktop/mobile WhatsApp ordering and authentication/MFA. Together with the dedicated development reset case, 16 browser scenarios passed.
- Production file tracing was checked: none of the 39 manifests includes private local backup/test files. Backup-directory tracing warnings remain nonblocking.

The isolated test server uses `.next-reset-ui` so it does not compete for the owner's normal Next development lock. All fixture stock/prices/orders/payments exist only in test databases on non-5432 ports. The source business PostgreSQL database is never recreated, reset or dropped.

Screenshots were visually inspected. Evidence is in `.local-test-db/reset-all-final/`: `reset-all-confirmation.png`, `reset-all-urdu-mobile.png`, `development-last-run.json` and `production-last-run.json`. Both runs report no failed tests. Read-only source-business checksums confirmed existing products, inventory balances, orders, sales, payments, audit records and owner accounts remained unchanged. The completion message describes the completed reset rather than claiming that balances remain zero after new stock has been received.

Remaining activation step: the real local enable flag and exact target must be explicitly configured for the intended development/testing database. The feature remains disabled in the real project configuration. No code blocker remains; backup creation/restoration was exercised successfully using the installed PostgreSQL tools.

## Changed files

- `src/app/admin/(protected)/inventory/page.tsx`
- `src/components/admin/reset-all-inventory.tsx` (new)
- `src/app/admin/reset-actions.ts`
- `src/app/admin/(protected)/inventory/reset/page.tsx` (legacy route redirects)
- `src/services/inventory-reset.ts`
- `src/services/inventory-reset-workflow.ts` (new)
- `src/lib/all-inventory-reset.ts`, `src/lib/all-inventory-reset-token.ts` (new)
- `scripts/prepare-inventory-reset.ts`
- `src/app/globals.css` (scoped Danger Zone/dialog details)
- `messages/admin.en.json`, `messages/admin.ur.json`
- `.env.example` (comments only), `.gitignore`, `next.config.ts` (separate isolated test output)
- `scripts/database-test-runner.ts`, `playwright.reset.config.ts`
- `tests/integration/reset-browser-fixture.ts`, `tests/reset-e2e/all-inventory-reset.spec.ts` (new)
- `tests/unit/all-inventory-reset.test.ts`, `tests/unit/inventory-reset-workflow.test.ts` (new)
- `tests/admin-e2e/simple-shop.spec.ts` (production-disabled assertion)
- `docs/RESET_ALL_INVENTORY.md` (this report)

No database schema change, migration, Git push or deployment was performed. No real inventory was reset.
