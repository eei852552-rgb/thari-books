# THARI BOOKS V1 Release Scope

## Purpose
V1 is a single-owner digital E-book shop. The owner is the only seller. Customers browse published PDF/E-book listings on the public website and complete ordering through the existing THARI BOOKS Telegram bot.

## V1 customer journey
1. Browse the public book catalogue without signing in.
2. Open the existing Telegram bot from a catalogue action.
3. Send `/books` to view the current published list and authoritative prices.
4. Send `/buy <number>` to create an order.
5. Follow the payment instructions returned by the bot (currently WavePay).
6. Submit the transaction reference with `/pay <order number> <reference>`.
7. The owner manually checks the actual payment record. A submitted reference is not proof of payment.
8. Deliver the original PDF only after payment is verified.

## V1 included
- Public, read-only book catalogue and search.
- One owner / one seller operating model.
- Existing Telegram Store Bot as the ordering and customer-guidance channel.
- Existing published-book records, private PDF storage and public cover storage.
- Existing order, payment-review, support-ticket and admin-reply workflows.
- Existing backup, restore, monitoring and security safeguards.

## V1 excluded (retain for V2; do not delete)
- Third-party seller onboarding and seller dashboards.
- Multi-vendor marketplace listings, commissions, subscriptions and seller wallets.
- Seller staff / order-manager features.
- Affiliate, promotion and paid featured-placement programs.
- Advanced AI/OCR authoring and automated content generation.
- Any new payment provider or automatic payment verification.

## Preservation rules
- Do not delete or overwrite books, original PDFs, covers, orders, payment records, support tickets, backups or existing bot credentials.
- Do not run production order/payment tests or create fake customer orders.
- Do not activate, deactivate or alter the Sales Gate or Emergency Mode without separate explicit approval.
- Do not change payment destinations or payment verification rules without separate explicit approval.
- Keep V2 code/data in the repository and database. Exclude it from the V1 customer journey through non-destructive scope controls only.
- No V1 release is considered complete until CI passes and the owner-facing live purchase/delivery journey has been verified safely.

## Known V1 limitations at this stage
- Website catalogue does not create orders directly; it hands customers to Telegram.
- Bot currently supports WavePay reference submission and manual Admin verification.
- KBZPay is not configured.
- Website checkout, web order creation and direct PDF delivery are not part of this V1 cut.
