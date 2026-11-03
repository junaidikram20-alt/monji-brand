# MONJI BRAND - COMPLETE CODEX PROJECT BRIEF

This is the single source of instructions for the Monji Brand project. No second specification or AGENTS.md is required. Codex must read this file before beginning the assigned work.

## 1. Assigned roles

Act as the project's principal full-stack engineer, software architect, database engineer, UI/UX engineer, accessibility and localization engineer, security engineer, and QA engineer. Implement working code, not just mockups. Work within the currently opened Monji Brand workspace only.

## 2. Goal and scope

Build a professional, mobile-first rice e-commerce website named **Monji Brand** for customers in Pakistan. Customers can browse rice types, select packaging and bag quantity, and place an order with delivery information. A separate owner-only admin dashboard lets the owner manage products, categories, stock, images, prices, and orders.

Start with these four editable categories:
- Toota
- Kainat Kacha
- Kainat Steam
- Adwar

Each rice product can offer 25 kg and/or 50 kg **polythene bags**. These are variants of a product, each with its own price, available stock, SKU, and availability. Quantity represents number of bags; total weight = bag count x weight per bag. Do not make the four categories hardcoded limits: the owner must be able to add more later.

## 3. Approved technology stack (locked)

- Next.js App Router, React, TypeScript
- Tailwind CSS and shadcn/ui
- Next.js server-side routes/actions for backend logic
- PostgreSQL and Prisma ORM
- An established, maintained authentication solution compatible with Next.js (e.g., Auth.js)
- next-intl for English/Urdu translations and RTL/LTR
- next-themes for light/dark mode
- React Hook Form and Zod for validated forms
- Playwright for end-to-end tests; Vitest for unit tests
- Deployable to Vercel with managed PostgreSQL and appropriate external image storage

Use the versions already present in the repository if suitable. Do not replace the approved stack or introduce microservices without explicit owner direction.

## 4. Public storefront

Build:
- Homepage with premium branding, a clear headline, category navigation, featured products, and ordering CTA.
- Shop/catalog with category, availability, and pack-size filters; search and sorting.
- Category pages for Toota, Kainat Kacha, Kainat Steam, and Adwar, plus newly created categories.
- Product detail pages: product images, localized name/description, category, 25 kg / 50 kg options, price and availability, quantity selector, and Add to Cart.
- Shopping cart where customers can change bag size, bag quantity, or remove items.
- Guest checkout (customer account NOT required for initial version).
- Order success page with unique order reference and confirmation summary.
- Responsive navigation, footer, contact/business-info placeholders and appropriate empty/error/loading states.

Do not display imaginary reviews, certifications, addresses, contact details, stock figures, prices, or delivery promises as real. Use clearly marked development placeholders until the owner supplies content.

## 5. Checkout and order workflow

Required checkout fields:
- Customer full name
- Pakistani mobile number (validate formats like 03XXXXXXXXX and +923XXXXXXXXX)
- City
- Complete delivery address
- Explicit address-review confirmation checkbox before submitting
- Optional area/landmark and order note

Show items, packaging size, bag quantities, subtotal, configurable delivery charge, and total before confirmation. Implement server-side validation, price recalculation, stock checks, duplicate-submit protection, and transactional order creation. Never trust prices sent by the browser.

Initial payment option can be **Cash on Delivery** as a configurable placeholder; do not enable real payment collection without the owner's approval and verified business rules. Store an order lifecycle such as Pending, Confirmed, Packed, Shipped, Delivered, Cancelled; owner can update statuses in admin. Delivery regions, charges, policies, and notifications remain configurable pending owner decisions.

## 6. Separate owner-only admin

Provide a separate `/admin/login` and protected `/admin` area, visually distinct from the customer storefront. No public admin signup, no open registration endpoint, and no guest access to admin routes or APIs.

Security requirements:
- Provision the one owner account through a controlled setup process; do not hardcode credentials or expose them in source control.
- Use an established authentication framework and secure session cookies (HttpOnly, Secure in production, appropriate SameSite), session expiration, logout, and server-side authorization on every admin action.
- Store password hashes using a suitable modern password hashing scheme if password login is used; support strong MFA/passkeys where practical.
- Use rate limiting and safe login-error messages; protect against CSRF as appropriate for the chosen auth/session mechanism.
- Keep secrets in environment variables and a gitignored `.env.local`; provide `.env.example` without real values.
- Validate all admin inputs with Zod server-side; enforce safe file uploads (type/size checks, unpredictable filenames, authorized upload endpoints).
- Log important admin operations and protect sensitive customer data. Never claim the site is impossible to breach.

Admin functionality:
- Dashboard with orders, revenue/order totals, and low-stock indicators derived from real data.
- Create, edit, hide/show, reorder, and archive rice categories; localized English and Urdu names.
- Create, edit, activate/deactivate products and their localized descriptions.
- Upload, replace, reorder, and remove product photos; select a primary image; use secure object/image storage, not local ephemeral production storage.
- Manage 25 kg and 50 kg variants, SKUs, prices in PKR, and stock quantity per variant.
- View, search, filter, and update orders; see delivery details and ordered items.
- Stock adjustment with reason and transaction history; prevent negative inventory and record changes.
- Export orders or inventory CSV where safe and useful; ensure exports require admin authorization.

Deleting categories/products must not erase historical order items. Use safe archival or relational constraints. Historical orders must retain a snapshot of purchased names, weights, prices, and quantities.

## 7. English, Urdu, typography and themes

- A visible English / اردو language switcher, with translations for all customer-facing and admin UI messages.
- English uses LTR; Urdu uses RTL with correct alignment, field layout, icons, menus, and breadcrumbs.
- Use high-quality readable fonts: a clean Latin sans serif such as Inter, and a legible Urdu-capable font (for example Noto Nastaliq Urdu when appropriate), loaded through a compliant source.
- Provide accessible light and dark themes with readable contrast, consistent spacing, professional hierarchy, visible focus styles, and responsive behavior.
- Do not randomly change approved styling or typography in subsequent tasks. Keep a coherent brand design system that can be adjusted later by owner instruction.

## 8. Data model and correctness

Design Prisma models for at least:
- AdminUser / auth-related entities as required by the chosen auth provider
- Category (slug, ordering, active status, localized names)
- Product (category relation, localized content, active state)
- ProductImage (url/key, ordering, primary flag)
- ProductVariant (weightKg: 25 or 50, SKU, price as Decimal, stockBags)
- Order (reference, customer fields, shipping address snapshot, subtotal, shipping charge, total, payment method, order status)
- OrderItem (immutable product/variant snapshot, price, bag quantity, weight)
- StockMovement (variant, signed quantity, reason, order link where relevant)
- AuditLog (admin operations)

Use Decimal or integer minor units for monetary amounts, never floating-point JS arithmetic for money. Store timestamps and migration history. Use database transactions for order creation and inventory reservation/deduction. Define and test cancellation/restock behavior to avoid double restocking. Do not generate fake live business orders or products.

## 9. Engineering quality and testing

- Maintain a clear modular code structure with reusable components and separation of UI, validation, services, and persistence.
- Add useful error handling, loading/empty states, input validation, accessible labels, keyboard navigation, and mobile responsiveness.
- Create tests for: category creation/edit, price/variant selection, quantity calculation, cart totals, checkout validation, order creation, concurrent stock protection, admin unauthorized access, order-state changes, bilingual/RTL rendering, and light/dark toggling.
- Run available lint, typecheck, tests, and build commands after implementation; report the actual outputs and any blockers. Do not claim tests passed without running them.

## 10. Development phases

Phase 1: Inspect existing workspace; initialize app only if needed; establish approved stack, base layouts, theming, localization, database schema, and project configuration.

Phase 2: Build homepage, catalog, category/product pages and shopping cart using database-backed products.

Phase 3: Build checkout validation, safe order persistence, stock handling, and order confirmation.

Phase 4: Add owner-only admin login and server-protected dashboard.

Phase 5: Add admin category, product, variant, photo, stock, and order management.

Phase 6: Complete bilingual UX, responsive styling, accessibility, security review, automated tests, and report/export functions.

Phase 7: Prepare production configuration, deployment checklist, and GitHub delivery; deploy only when explicitly authorized.

Begin with **Phase 1 only** when the owner gives the startup command. Do not automatically start the next phase after reporting completion.

## 11. Strict Codex restrictions and decision policy

1. Stay within the **Monji Brand rice e-commerce project** and this workspace. Do not read, edit, delete, or reorganize any unrelated VS Code projects.
2. Treat this file as the project's single source of scope guidance. No extra master specification or AGENTS.md is necessary.
3. Do not repeatedly ask the owner to choose frameworks, stack, colors, fonts, database, or architecture already determined here.
4. Make small, sensible implementation decisions using these requirements and the existing repository conventions; clearly note assumptions in the completion report.
5. Do not add new categories beyond the specified four as actual production content without owner input (but make category creation dynamic).
6. Do not invent prices, brand logo, contact details, delivery charges, warehouse figures, policies, or customer data. Use labeled placeholders or empty settings.
7. Do not introduce unrelated features or change working functionality without a reason connected to the assigned task.
8. Do not ask permission for ordinary in-scope code edits where tooling allows them; still obey all required extension, operating-system, service, security, and destructive-action approvals.
9. Never bypass required permission prompts. Never run destructive commands, change production data, purchase services, configure live payments, deploy, or push code without clear owner approval.
10. For each command: inspect relevant files, implement ONLY the assigned phase/task, run relevant checks, summarize changed files/tests/issues, then **STOP and wait for the next user command**.
11. Keep owner secrets safe. No keys, passwords, access tokens, real customer records, or `.env` files in commits or AI responses.
12. If a true blocker requires owner-specific business facts, explain the specific blocker once; continue any other safe work within the current task.

## 12. GitHub workflow

- Use Git from the start and a sensible `.gitignore` (exclude `.env*` except `.env.example`, credentials, build outputs, uploads, and local database data).
- Prefer a **private GitHub repository** named `monji-brand`.
- The owner will provide GitHub repo/remote access. Never guess the username or credentials.
- Make local commits only when authorized by the current task or established workflow; provide a summary of changes.
- Do not execute `git push`, create a remote, merge, force-push, or deploy until the owner explicitly asks. On approval, review `git status`, diffs, secret exposure, and test results first.
- Pushing code to GitHub is distinct from launching the live website.

## 13. First Codex command

Read `MONJI_BRAND_CODEX_ALL_IN_ONE.md` fully. This is a new independent Monji Brand project. Work only in the currently open workspace. Follow the locked stack, scope, security, and strict operating rules. Inspect the workspace, document a short implementation plan, and implement **Phase 1 only**. Do not ask unnecessary questions about choices already made. Do not deploy or push to GitHub without my explicit approval. Run appropriate checks, report completed work and blockers, then stop and await my next instruction.
