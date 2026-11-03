# Admin login: diagnosis and private setup

## Exact cause in this checkout

Inspection found only `.env.example`; there was no `.env` or `.env.local`. `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` were also absent from the inspected process environment. The previous login page explicitly disabled its fieldset unless all three variables were nonempty. The example template does not supply runtime configuration or provision an owner.

No PostgreSQL Windows service or listener on local port 5432 was found. `psql`, `pg_isready` and Docker were not available in PATH. No chosen development connection URL was supplied, so the actual application database and actual owner account cannot be verified or created without your private setup. Existing stopped test clusters are test-only and are never substituted for your development database.

## What changed

- Login readiness now validates configuration and checks live PostgreSQL connectivity, all committed migrations, actual auth fields and exactly one owner with a valid Better Auth credential hash. An enrolled owner's MFA record must also exist. Missing or broken setup keeps the form disabled, with a safe terminal instruction. No secret, owner email, password hash or raw database error is sent to the browser.
- `admin:check` reports variable names/presence and a fixed readiness status without values.
- `admin:configure` asks for your real development PostgreSQL URL privately, validates connectivity and exclusively creates an ignored `.env.local`. It retains an existing supplied auth secret; otherwise it generates one cryptographically. It never overwrites `.env.local`, creates a database, starts a server or runs migrations.
- `owner:provision` reads your chosen name/email/password through hidden interactive terminal prompts, confirms the password, hashes it, creates the single owner and records the audit event. No plaintext owner password is written to a file or accepted from command arguments/environment variables. Existing accounts are not replaced or promoted.
- `owner:password` verifies the existing owner's current password, stores only the replacement hash, revokes all sessions and pending verification challenges, and audits the change. MFA enrollment and recovery codes remain intact.
- Prisma configuration and terminal tools now follow the same Next.js environment-file loading order, including `.env`, `.env.local` and mode-specific files.

Existing Better Auth scrypt hashing is retained as the established memory-hard password solution; it is the library's default, and changing algorithms would break existing hashes without a migration. See [Better Auth security](https://better-auth.com/docs/reference/security). Environment loading and escaped dollar signs follow the installed Next.js guidance; see [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables).

## Your exact first-time procedure

Run these commands yourself in a normal local PowerShell terminal. Do not paste credentials into chat. The interactive tools deliberately refuse redirected/noninteractive input. Input is hidden; no asterisks or password text are printed. Backspace edits the input, Ctrl+U clears it, and Ctrl+C cancels.

### 1. Obtain a real development PostgreSQL database

If you already have a dedicated development database, use its actual connection information. If not, install PostgreSQL and pgAdmin using the [official Windows download](https://www.postgresql.org/download/windows/). Choose your own private server password during installation and start that PostgreSQL service.

In pgAdmin, connect to that server using your private server credentials. Create a login role and a separate development database, choosing their names/password yourself; assign that role as the database owner so it can apply this application's schema migrations. Do not reuse a production database for this setup.

The connection URL has this **template**, whose bracketed parts must be replaced with your real choices:

```text
postgresql://<database-role>:<URL-encoded-database-password>@<actual-host>:<actual-port>/<development-database>
```

URL-encode reserved characters in database credentials. The database password is distinct from the Monji owner password. The helper accepts the complete URL through a hidden terminal prompt; do not place it in a command argument or chat.

### 2. Create private local configuration

```powershell
Set-Location -LiteralPath 'D:\project rice'
npm.cmd run admin:configure
```

Enter the real development PostgreSQL URL. At the admin-origin prompt, press Enter to use the already supplied `http://localhost:3000`, or enter the exact origin of your existing local server. Use the same hostname and port in the browser; `localhost` and `127.0.0.1` are different origins.

Only after PostgreSQL answers `SELECT 1` will the tool create `.env.local` with the connection URL, auth secret and auth URL. No values are printed. The file is ignored by Git and created with private file permissions where supported; keep your Windows workspace accessible only to trusted local users.

If `.env.local` already exists, the helper refuses to overwrite it. Edit missing settings in that file privately instead. `DATABASE_URL` must be your actual PostgreSQL connection, `BETTER_AUTH_URL` the exact local admin origin, and `BETTER_AUTH_SECRET` a cryptographically generated secret of at least 32 characters. Preserve any existing valid auth secret; do not rotate it casually because it protects existing encrypted authentication/tracking data. Never place an owner password in an environment file. Do not set any secret with a `NEXT_PUBLIC_` prefix.

### 3. Apply the existing schema without resetting data

Review the committed files under `prisma/migrations/`, then, against the chosen dedicated development database:

```powershell
npm.cmd run db:deploy
```

This uses committed migration deployment, not a reset. Never run `prisma migrate reset`, `db push --force-reset` or data-deletion commands for this task. If a populated existing database has no compatible Prisma migration history, stop and have its authorized administrator review/baseline it before applying the foundation migration. No data is deleted by the setup tools, and no migrations are automatically run by configuration or provisioning.

### 4. Choose and provision your private owner credentials

```powershell
npm.cmd run owner:provision
```

Enter, at the hidden prompts:

1. Your display name.
2. Your own private owner email.
3. Your chosen password, 16–128 characters.
4. The same password again for confirmation.

The account is created only if no owner exists. The database already enforces a single-owner partial unique index; the provisioning transaction also checks existing owners and email conflicts. Public registration, invitation and role-editing endpoints stay closed.

### 5. Check readiness and restart the existing dev server

```powershell
npm.cmd run admin:check
```

Proceed when it reports `READY`. In the terminal currently running `next dev`, press Ctrl+C once, then restart from the project directory:

```powershell
npm.cmd run dev
```

Do not launch a second development server for the same checkout. Environment changes require a restart to avoid cached auth configuration. Refresh the login page after provisioning; readiness is checked per request rather than cached permanently.

Open:

- Login: <http://localhost:3000/admin/login>
- Dashboard: <http://localhost:3000/admin>

The form becomes enabled only after readiness checks pass. Enter the owner credentials you chose. If MFA enrollment is required by the existing configuration, finish it at `/admin/security`, save recovery codes privately, and sign in again. Do not disable required MFA as a workaround. Production continues to require enrollment by default; enrolled owners always need a server-verified second factor.

## Change your password later

```powershell
Set-Location -LiteralPath 'D:\project rice'
npm.cmd run owner:password
```

Enter the owner email, current password, new password and confirmation privately. All active sessions are revoked; log in again with the new password and the existing MFA factor. There is no public password-reset or MFA-disable bypass. If the current password is lost, use a deliberate trusted administrator recovery procedure rather than creating another owner or sending secrets through chat.

## Diagnose a remaining problem

Run `npm.cmd run admin:check`; its output contains no secret values:

| Status | Action |
| --- | --- |
| Missing/invalid variable names | Privately correct environment configuration; restart the existing dev server. |
| `DATABASE_UNREACHABLE` | Start/check your selected PostgreSQL server, database, network access and private connection credentials. |
| `SCHEMA_OUTDATED` | Review and apply compatible committed migrations to the intended development database. |
| `OWNER_MISSING` | Run the interactive first-owner provisioning command. |
| `OWNER_INVALID` | Have the authorized administrator inspect the existing owner/credential/MFA state; do not replace data or add another owner. |
| `READY` | Refresh login, use the exact configured origin, and sign in with your privately chosen credentials. |

The internal login hint remains generic. Server diagnostics log only a fixed setup code, never connection values or credentials.

## Files changed for this task

| Area | Files |
| --- | --- |
| Login configuration/readiness | `src/lib/auth-configuration.ts`, `src/lib/admin-readiness.ts`, `src/services/admin-readiness.ts`, `src/lib/auth.ts`, `src/app/admin/login/page.tsx` |
| Existing login hint and translations | `src/components/admin/login.tsx`, `messages/admin.en.json`, `messages/admin.ur.json` |
| Private owner operations | `src/services/owner-account.ts`, `scripts/provision-owner.ts`, `scripts/change-owner-password.ts` |
| Private configuration and diagnostics | `scripts/configure-admin.ts`, `scripts/check-admin.ts`, `scripts/lib/admin-terminal.ts`, `scripts/lib/local-configuration.ts`, `prisma.config.ts`, `.env.example`, `package.json` |
| Verification | `tests/unit/admin-readiness.test.ts`, `tests/unit/owner-session.test.ts`, `tests/integration/database.ts`, `tests/admin-e2e/workflow.spec.ts` |
| Operating instructions | `docs/ADMIN_LOGIN_SETUP.md`, `docs/OWNER_OPERATIONS.md` |

No database schema migration, dependency, unrelated storefront design, real owner account or real environment file was changed by this task. Random generated credentials used by automated checks belong only to isolated test fixtures.

## Verification results — 28 October 2026

| Check | Result |
| --- | --- |
| Production build, lint, TypeScript | Passed. |
| Unit tests | 115 passed across 12 files. One initial concurrent run timed out in an existing product-selection test; the independent full rerun passed. |
| Real isolated PostgreSQL + Prisma | All six migrations applied; 29 integration checks passed. Includes connection, first-owner creation/hash/audit, second-owner refusal, password verification/change/session revocation, permissions and existing order/payment workflows. |
| Production-server browser suite | Final run: 5 passed. Includes valid owner login, incorrect password, valid non-owner refusal, anonymous route/API denial, CSRF rejection, HttpOnly session persistence, module access, logout, rate limiting, session expiry/revocation, bilingual content, pricing and MFA. The first run timed out on the order scenario's final post-logout navigation while checks competed; the full independent rerun passed without changing timeouts or weakening assertions. |
| Private terminal input on Windows | A dummy-input PTY smoke test passed: input was received without echoing its characters. No real credentials were used. |
| Actual checkout `admin:check` | Expected NOT READY (exit 1): the three required environment variables remain missing. Actual development PostgreSQL/owner authentication cannot be tested until the owner privately configures their chosen database and account. |
| Actual localhost browser | `/admin/login` loads with Sign in disabled; anonymous `/admin` redirects to `/admin/login`. These are verified URLs, not a claim that actual owner setup has been completed. |

Products (including inventory/prices), Categories, Discounts, Orders, Payments, Notifications and Settings returned HTTP 200 in the authenticated browser fixture. No failed test remains in the final reruns. No push or deployment was performed.
