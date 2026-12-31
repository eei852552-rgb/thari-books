# THARI BOOKS — Telegram Marketplace Implementation Plan

## Current direction

THARI BOOKS is operated through Telegram only. The existing \`@THARIBOOKS_StoreBot\` is the sole primary customer-facing bot. The former static React/Vite e-book catalogue remains in the repository as legacy code and is not part of the current customer journey.

## Safety and operating rules

- Keep Marketplace sales closed (\`sales_enabled=false\`) until the owner explicitly approves launch.
- Do not create additional customer-facing bots or rotate existing bot tokens.
- Seller registrations and products remain private/pending until Admin approval.
- Buyer payments go directly to sellers. THARI BOOKS does not collect or hold buyer payments.
- Seller subscriptions use WavePay only; Admin verifies actual receipt manually before activating paid plans.
- Marketplace commission is 0%.
- Never generate E-book content with AI or publish AI-generated books.
- Keep private storage, RLS default-deny and service-role-only backend operations.
- Do not make destructive production changes or launch sales without explicit owner approval.

## Seller package policy

| Package | Monthly fee | Product limit | Monthly promotion quota |
|---|---:|---:|---:|
| FREE | 0 MMK | 3 | 0 |
| VIP | 10,000 MMK | 10 | 0 |
| PREMIUM | 20,000 MMK | 50 | 4 |
| BUSINESS | 35,000 MMK | 200 | 12 |

A 7-day free trial begins after Admin approval. BUSINESS includes up to three order-manager staff accounts, brand profile fields, advanced reporting and priority for featured requests. PREMIUM and BUSINESS may request featured placement, subject to Admin approval.

## Phase 1 — Build

Implementation scope:
1. Telegram-only customer workflow through the existing Store Bot.
2. Seller registration, rights confirmation, Admin approval, subscription plans, plan limits and WavePay manual verification.
3. Product listing, product images and private file uploads for supported digital formats.
4. Admin product review and approved-product autopost.
5. Marketplace browsing and featured placement requests with Admin review.
6. Buyer-to-seller order workflow and event history.
7. Seller order management, customer records, package-gated reports and AI assistance.
8. BUSINESS staff management, branded store profile and advanced reports.
9. Support/complaint/suggestion workflow, Admin replies, incident tracking and health notifications.
10. Emergency controls and encrypted backup/restore workflow code.
11. Bot registry alignment: Store Bot enabled; dormant internal bot webhooks fail closed when their registry flag is disabled.

**Build implementation status:** feature code is deployed and source is tracked in this repository. Phase 1 does not include a claim that end-to-end tests or a restore drill have passed.

## Phase 2 — Test and fix

Begin only after the Phase 1 build is complete. Required checks:
- Review CI, function deployment status, migrations, RLS, grants and bot registry consistency.
- Exercise seller onboarding and Admin approval using safe test records.
- Exercise each supported product file type, private storage and seller-only file retrieval.
- Verify product approval, Marketplace listing and channel autopost.
- Exercise order state transitions and confirm staff cannot verify payment or approve products.
- Exercise plan expiry, staff access removal, featured requests and Admin decisions.
- Exercise support, incident, emergency-on/off and system-health notifications.
- Configure the four GitHub Actions backup secrets directly in GitHub, run an encrypted backup, verify artifact/checksum, and conduct a restore drill into a new empty Supabase project.
- Record every result and fix failures before Phase 3.

## Phase 3 — Operate and launch

Not started. Only after Phase 2 passes and the owner explicitly approves:
- Review public product catalogue and seller readiness.
- Confirm seller subscription collection and manual verification process.
- Explicitly approve changing \`sales_enabled\` from false.
- Begin operating and monitor incidents, support, backups and seller activity.

## Legacy code

The old static React/Vite reader remains archived in the repository for reference. Do not resume website-focused work unless the owner explicitly changes the Telegram-only decision.
