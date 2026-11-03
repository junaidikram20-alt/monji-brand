# Customer WhatsApp ordering

The customer selects actual published products, 25 kg/50 kg bags and quantities, adds them to the existing cart, and enters name, phone, city and complete address at checkout. Checkout shows every line, quantities, prices, discounted line totals, delivery and the calculated total. Direct Order Now requests remain supported.

**Place Order via WhatsApp** saves a real PostgreSQL order using the existing transaction, price recalculation, reservation, unique reference and guest-session idempotency mechanisms. Only after saving does the browser navigate a customer-initiated chat window to the official `https://wa.me/<number>?text=<URL-encoded message>` URL. The URL uses saved order-item snapshots, not submitted prices or the current catalog after later price edits.

The destination defaults to the owner-supplied `923024444264` (03024444264). Change it at **More options → Settings → WhatsApp Ordering**. This owner-only, audited setting is persisted in `StoreSettings.contactDetails.whatsappNumber`; other contact and delivery settings are preserved. Ordinary contact edits preserve the WhatsApp setting. No migration is required.

The customer must manually tap **Send** in their own WhatsApp account. The website has no WhatsApp API sender, delivery receipt integration or automatic sent/paid flag. An opened chat does not change Pending status. Existing owner confirmation/rejection and stock reservation/release rules remain unchanged.

The private receipt includes **Reopen WhatsApp Message**, a normal link that also handles popup blocking or a closed chat. Refreshing or reopening uses the same saved order and never calls order creation. The receipt retains its existing guest-token access protection. Delivery costs that have not been configured remain explicitly pending agreement with the owner; the message identifies the rice total without suggesting free delivery.

English and Urdu interfaces and message labels are supported. Messages include the unique reference, customer details, every line's saved product name, bag size, bag count, price and total, discounts/delivery, Pending payment status and request for confirmation.

## Files changed

- `src/lib/whatsapp-order.ts` — number validation, configurable destination resolution and bilingual message formatting.
- `src/services/whatsapp-order.ts` — persist through existing order service and format saved snapshots.
- `src/services/whatsapp-settings.ts` — transactional owner-only configuration and audit.
- `src/app/actions/checkout.ts` — return the saved order reference and WhatsApp URL.
- `src/components/store/checkout-form.tsx` — detailed cart, customer validation and browser handoff/fallback.
- `src/app/[locale]/order/[reference]/page.tsx` — private receipt and reopen link.
- `src/app/admin/actions.ts`, `src/app/admin/(protected)/settings/page.tsx` — owner setting action/form.
- `src/services/website-admin.ts` — preserve the destination when editing other contact fields.
- `messages/store.en.json`, `messages/store.ur.json`, `messages/admin.en.json`, `messages/admin.ur.json` — translations.
- `tests/unit/whatsapp-order.test.ts`, `tests/integration/whatsapp-order.ts`, `tests/admin-e2e/whatsapp-order.spec.ts` — new coverage.
- `tests/integration/database.ts`, `playwright.admin.config.ts` — register the new checks.
- `tests/admin-e2e/simple-shop.spec.ts` — use the new checkout button label in existing acceptance coverage.
- `docs/WHATSAPP_ORDERING.md` — this report.

## Verification

Unit tests: 225 passed across 20 files. TypeScript, lint and production build passed. The build retains the existing nonblocking development-backup tracing warning.

PostgreSQL: 81 integration checks passed, including five new WhatsApp checks, plus the existing additive inventory migration and separate reset/offline-request suites. An initial run caught inactive test variants; the fixtures were corrected to publish their variants explicitly. A later run expired during existing owner provisioning after a reported 32-minute transaction gap; a fresh run passed without changing application transaction timeouts.

Browser: all 9 scenarios passed, including four new English/Urdu desktop/mobile WhatsApp cases and the existing navigation, shop/owner confirmation and authentication/MFA regression cases. Verified the real product/Add to Cart/checkout path, both bag sizes, customer validation, multiple products, configured destination, real reference, Pending admin detail, unchanged reservations on reopen, no payment entries, private receipt access and owner configuration through the settings form. Retained evidence is in `.local-test-db/whatsapp-order-final/`: checkout/receipt screenshots for all four locale/viewport combinations, plus `last-run.json` with no failed tests.

All fixture prices, products, orders and stock belong to isolated PostgreSQL clusters on non-5432 ports. The real database has not been reset or populated with test orders. No Git push or deployment was performed.

Browser handoff tests intercept only the external `wa.me` destination, so no actual WhatsApp message is sent or delivery claimed. Native WhatsApp installation/sign-in and the customer's final Send action require the customer's device.

Official click-to-chat reference: https://faq.whatsapp.com/5913398998672934
