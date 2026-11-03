# Owner-requested development/test zero-stock review

**Status: prepared, not performed.** Your attachment requires a verified backup and explicit confirmation identifying the database and affected records, and says not to perform a destructive reset automatically merely because the prompt was pasted.

The following review is generated from the configured local PostgreSQL database. Its database name contains a trailing space; that character is preserved in the confirmation phrase. Verify that this exact database is your intended development/testing database.

<!-- RESET_REVIEW_BEGIN -->
- Database: `"monji_brand "` on local PostgreSQL port 5432.
- Verified backup: `D:\project rice\.local-test-db\inventory-backups\2026-10-30T12-09-16-344Z-inventory.dump`.
- SHA-256: `0c198f9e2a0d050903d19ac4b2afa866edb33078250ca97bdf2d3f089d8c55a3`.
- Actual restore verification: 32 public tables matched their source snapshot.
- Variants: 8; available bags: 376; reserved bags: 0.
- Active orders: 0; historical orders: 0; manual sales: 0; existing stock movements: 4.
- Reset applied: **No**.

| Rice product | Bag size | Available bags to zero | Reserved bags |
|---|---:|---:|---:|
| Toota | 25 kg | 0 | 0 |
| Toota | 50 kg | 0 | 0 |
| Kainat Kacha | 25 kg | 69 | 0 |
| Kainat Kacha | 50 kg | 0 | 0 |
| Kainat Steam | 25 kg | 0 | 0 |
| Kainat Steam | 50 kg | 0 | 0 |
| Adwar | 25 kg | 307 | 0 |
| Adwar | 50 kg | 0 | 0 |

Required exact confirmation:

```text
ZERO "monji_brand " 8 VARIANTS 18dfc5cf
```
<!-- RESET_REVIEW_END -->

## What will happen after confirmation

The owner-only service locks all reviewed variants in a serializable transaction, re-checks the database identity, available/reserved balances, active orders, backup hash, snapshot digest and confirmation. It then sets available stock to zero and adds a clearly identified `OWNER CONFIRMED DEVELOPMENT/TEST ZERO RECONCILIATION` movement per reviewed variant and a reset audit event. No historical movement is deleted. Retry protection prevents a duplicate reconciliation.

Product names, categories, photos, prices, account access, historical orders, payments and existing audit records are preserved. Any active order, reserved bag, changed inventory or mismatched database blocks the operation. Genuine orders are never cancelled automatically. The private backup is required to exist unchanged and to have been verified by actual restoration; the preparation must be refreshed if older than 24 hours.

## Safety and restore verification

`npm.cmd run inventory:prepare-reset` creates a timestamped PostgreSQL custom archive under the Git-ignored `.local-test-db/inventory-backups/`. The folder is restricted to the current Windows account. No database password, authentication secret, session token or private customer record is printed.

Preparation exports a consistent read-only PostgreSQL snapshot shared with `pg_dump`, validates the archive index with `pg_restore`, restores into a separate local PostgreSQL cluster on a random non-5432 port, and compares every public table's row count and deterministic checksum. Checksum comparisons normalize time zones and use deterministic byte collation. The restored cluster is stopped cleanly; the source database is never reset, recreated or dropped.

The completed backup and verification files remain private. The owner review page is `/admin/inventory/reset`; it requires normal owner authentication and is unavailable in production. The apply action also requires explicitly enabled development/test settings and the exact database target. It is disabled by default and has not been enabled in the private `.env`.

Only **after** the explicit confirmation, enable the local development gate and restart the existing dev server (do not start a second instance):

```powershell
$env:MONJI_ENABLE_TEST_RESET='true'
$env:MONJI_RESET_TARGET='monji_brand '
npm.cmd run dev
```

Then sign in privately as the existing owner, review `/admin/inventory/reset`, enter the full confirmation phrase and confirm that the named database is the intended development/test database. No owner password should be entered in chat. Disable the gate after completing this one-off testing reset.

If the plan expires or stock/orders change before confirmation, run `npm.cmd run inventory:prepare-reset` again and review its new confirmation phrase instead of forcing an old plan.
