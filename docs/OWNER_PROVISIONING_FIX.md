# Private owner provisioning repair

## Confirmed cause

The previous raw terminal reader treated CR and LF as independent submissions. A reproduction sent a valid name followed by CR, started the email prompt, then delivered the remaining LF: the email prompt resolved with an empty string. Schema validation correctly rejected that empty field but reported only a generic combined name/email/password error. The previous reader also discarded everything after Enter in one data event and resumed input before installing its listener, creating additional buffered/pasted-input failure cases.

The replacement preserves CRLF state and unconsumed input across prompts and attaches listeners before resuming the stream. Backspace, Unicode, Ctrl+U, cancellation, maximum input length and terminal restoration remain supported. Input is never echoed. Name/email/password validation now produces field-specific safe messages; passwords retain the 16–128-character requirement and are never trimmed. Confirmation remains an exact comparison. Existing Better Auth password hashing, the single-owner database constraint, audit logging, authorization and MFA are preserved.

## Actual development database

Read-only queries verified local PostgreSQL on port 5432 as user `postgres`. The existing database still has the trailing-space name `monji_brand ` and is addressed by the previously fixed `%20` URL. No connection setting or secret was changed by this repair.

All six committed Prisma migrations are finished and not rolled back. `User`, `Account`, `Session`, `Verification` and `TwoFactor` tables exist. There are zero owners. `npm.cmd run admin:check` therefore reports `OWNER_MISSING`; migrations do not need to be rerun for this repair. No real database records were added, updated or deleted.

## Create your chosen account privately

Run in your local PowerShell terminal:

```powershell
Set-Location -LiteralPath 'D:\project rice'
npm.cmd run owner:provision
```

Enter your own display name (2–100 characters), valid email, password (16–128 characters), then the exact same password again. All four prompts hide input. Enter one answer at each prompt; never send credentials to chat. The command refuses to replace an existing owner or promote another existing account. Only the password hash is stored.

Then run:

```powershell
npm.cmd run admin:check
```

It should report `READY`. Open <http://localhost:3000/admin/login>, sign in with your chosen account and confirm the redirect to <http://localhost:3000/admin>. Complete authenticator enrollment if required by your existing MFA configuration. Sign out, then visit `/admin` to confirm the redirect back to login. Real-owner login cannot be verified before you privately create that account; automated tests use isolated fixture accounts only.

If an existing development server has stale code, stop it in its original terminal and restart it once with `npm.cmd run dev`. Do not run a second server for the same checkout. Later password changes use `npm.cmd run owner:password` with your current password; sessions are revoked and MFA is retained.

## Changed files

- `scripts/lib/private-input.ts`: terminal reader and factory for direct regression tests.
- `scripts/lib/admin-terminal.ts`: reuse the reader; safe field-specific messages.
- `scripts/provision-owner.ts`: shared exact confirmation validation.
- `src/lib/owner-input.ts`: shared name/email/password validation and confirmation.
- `src/services/owner-account.ts`: use shared validation before hashing/provisioning.
- `tests/unit/private-input.test.ts`: split/coalesced CRLF, paste, resume ordering, editing, cancellation, limits and noninteractive refusal.
- `tests/unit/owner-input.test.ts`: valid/invalid names/emails, password boundaries, preserved spaces and confirmation mismatch.
- `docs/OWNER_PROVISIONING_FIX.md`: this report and private operating instructions.

## Verification results

- Original-reader reproduction: split CRLF incorrectly submitted an empty email; confirmed before replacement.
- Unit tests: 144 passed in 14 files, including the new terminal and validation regressions.
- Windows PowerShell/ConPTY smoke test: all four hidden prompts accepted a dummy CRLF input sequence, validated it and confirmed matching fixture passwords without echoing input.
- Lint, TypeScript and production build: passed.
- Fresh isolated PostgreSQL: six migrations applied and 29 integration checks passed, including password hashing/verification, single-owner enforcement, password rotation, session revocation and existing authorization/payment rules.
- Production browser suite: all five scenarios passed. Correct owner credentials redirect to `/admin`; invalid passwords and valid non-owner credentials are rejected; anonymous access/public registration/CSRF are blocked; dashboard modules load for the owner; logout, rate limits, expired/revoked sessions and MFA enforcement work. Test accounts exist only in the isolated fixture database.
- Real development setup: database connectivity and all six migrations verified; zero owners, so `admin:check` correctly reports `OWNER_MISSING`. Actual chosen-owner sign-in awaits the private provisioning step above.

No real credentials were collected, no actual owner was automatically created, and no real database records were changed. No push or deployment was performed.
