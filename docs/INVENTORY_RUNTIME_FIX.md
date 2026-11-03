# Inventory Prisma runtime repair

## Confirmed cause

The complete error in `.next/dev/logs/next-development.log` says:

```text
Invalid prisma.stockMovement.findMany() invocation
Unknown argument `occurredAt`. Available options are marked with ?.
```

The rejected field was `orderBy.occurredAt`. The nested `variant`/`product` predicate shown above it was not the root failure: the same original query succeeds in a fresh process against the actual database. Prisma 7.10.1's current generated client recognizes that field, and PostgreSQL already has it. All eight committed migrations, including the inventory migration, were finished and not rolled back.

`getDb()` previously returned `globalThis.prisma` indefinitely. Next.js development hot reload could update the service/generated code while retaining a client instantiated before the inventory fields existed. Generating a new client did not replace that already-created object. A stale runtime client therefore rejected the new field before querying PostgreSQL.

## Changes

- Added a signature derived from the current generated client's public scalar-field enums and Prisma version. The global client is reused when that signature matches and replaced when it is missing/outdated. A failed replacement does not overwrite the previous cache. Superseded clients are not disconnected under in-flight transactions; idle adapter connections expire normally.
- Regenerated the client using the existing schema. No models, columns or migrations were changed by this repair.
- Made inventory's shared relation predicates explicit: `StockMovement.variant.is` and `ProductVariant.product.is`. Empty relation filters are omitted. Product/category/search/weight predicates continue using existing schema fields. The page's variant query, history, dispatched totals and CSV export all use this shared builder.
- Retained effective movement dates, chronology, reservations and the immutable ledger. No error is swallowed or replaced with fabricated empty results. Unrelated query errors still propagate normally.
- Corrected the zero-history dispatch total from JavaScript negative zero to ordinary zero, discovered by the new empty-ledger regression test.

## Verification

- `npm.cmd run db:generate`: passed; Prisma client 7.10.1 generated.
- `npm.cmd run db:validate`: passed.
- TypeScript, lint and production build: passed.
- Full unit suite: 188 tests passed across 18 files, including cache-generation changes, legacy unversioned clients, safe reuse, failed construction, explicit relation shapes and empty filters.
- PostgreSQL integration suite: 48 checks passed, plus the separate legacy migration fixture. The new case queries a product with both approved bag variants and zero movements, then combines product, category, search, date and 25/50 kg filters. Existing history, cancellation/expiry, exactly-once dispatch, concurrent checkout, pricing/payment and immutable-record tests remain passing.
- Authenticated browser suite: eight scenarios passed. The new scenario signs in normally using an isolated fixture owner, loads `/admin/inventory` with both zero-stock variants and no history, filters each bag size and checks the empty CSV report with no browser runtime errors. Existing inventory stock changes, history, Urdu/RTL/themes, authorization, catalog, checkout/payment, session expiry and MFA checks also passed.
- Actual configured database: nine read-only inventory queries passed: unfiltered plus product/category/25/50 kg queries for all four existing products. The live cache recognizes `occurredAt`, includes it in its generated signature, and reuses the matching instance. Required inventory columns and all eight migrations were verified. Current real data has four product drafts and no configured variants/movements; no stock was invented to populate the page. `admin:check` reports `READY`.
- Existing development server at `http://localhost:3000`: login returns 200 with sign-in enabled; anonymous Inventory access redirects to login, with zero browser runtime errors. Updated schema-aware cache code is compiled in the running server's development chunks. Authenticated page checks use isolated fixture credentials; no actual owner password/session was requested or forged.

## Files changed

| File | Purpose |
| --- | --- |
| `src/lib/db.ts` | Schema-aware global Prisma client reuse. |
| `src/lib/prisma-cache.ts` | Public generated-field signature and safe cache replacement helper. |
| `src/services/inventory.ts` | Explicit shared relation predicates, omitted empty filters and normalized zero dispatch total. |
| `tests/unit/prisma-cache.test.ts` | Stale-client/cache replacement regression checks. |
| `tests/unit/inventory.test.ts` | Filter shape and empty-filter regressions. |
| `tests/integration/database.ts` | Real PostgreSQL empty-ledger/product/category/search/bag coverage. |
| `tests/admin-e2e/inventory-runtime.spec.ts` | Normal owner sign-in and zero-history inventory/CSV browser checks. |
| `docs/INVENTORY_RUNTIME_FIX.md` | This report. |

Generated client artifacts were refreshed, not edited manually. No real inventory, order, reservation, stock movement, owner account or session record was changed. No reset, schema migration, push or deployment was performed. Refresh the existing Inventory page; starting a second development server is unnecessary.
