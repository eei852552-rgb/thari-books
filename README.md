# THARI BOOKS — Telegram-first Digital Marketplace

**Current operating channel:** Telegram  
**Primary customer-facing bot:** [@THARIBOOKS_StoreBot](https://t.me/THARIBOOKS_StoreBot)  
**Current phase:** Phase 1 feature build implemented; Phase 2 verification remains pending.  
**Sales state:** Closed. \`sales_enabled=false\`.

> Telegram remains the primary operating channel. A read-only public book catalogue is being added to the GitHub Pages frontend; it reads published book records from Supabase. The website is for discovery only — it does not provide login, checkout, payment, order submission, or PDF downloads. The website change is tracked in PR #60 and is not publicly deployed by this branch.

## Operating model

- Sellers list digital products through the existing Store Bot.
- Seller registrations and products require Admin approval before public visibility.
- Buyers order through Telegram. Buyer payments go directly to the seller; THARI BOOKS does not collect or hold buyer payments.
- Marketplace commission: **0%**.
- Seller subscription payments are accepted by **WavePay only** and are manually verified by Admin before a paid plan is activated.
- A 7-day free trial begins after Admin approves the seller.
- No additional customer-facing bot, bot-token rotation, or sales activation is permitted without explicit owner approval.
- AI must not generate or publish E-book content on the owner's behalf.

## Seller packages

| Package | Monthly fee | Product limit | Monthly promotion quota |
|---|---:|---:|---:|
| FREE | 0 MMK | 3 | 0 |
| VIP | 10,000 MMK | 10 | 0 |
| PREMIUM | 20,000 MMK | 50 | 4 |
| BUSINESS | 35,000 MMK | 200 | 12 |

BUSINESS includes up to three order-manager staff accounts, brand profile fields, advanced seller reporting, AI business assistance, and priority for featured-product requests. PREMIUM and BUSINESS sellers may request featured placement; Admin approval is required.

## Implemented feature areas

- One primary customer-facing Store Bot with a registry execution guard.
- Seller onboarding, rights confirmation, Admin approval, subscription status and plan limits.
- Product listings with images and private file storage for PDF, EPUB, DOCX, XLSX, PPTX, ZIP, RAR, MP3, M4A, WAV, MP4 and TXT files (20 MB per file).
- Seller-only \`/product_file PRODUCT_UUID\` retrieval for the original uploaded file.
- Admin-controlled product review and Marketplace visibility.
- Telegram Marketplace listing, featured sorting after Admin approval, and approved-product channel autopost.
- Order lifecycle and event history. Seller staff may manage eligible order steps but cannot verify buyer payment.
- Seller customer records, reports, promotion quotas, and package-gated AI assistance.
- Support requests, complaints, suggestions, Admin replies, and incident/system-health notifications.
- Emergency controls and incident tracking.
- Encrypted backup/restore scripts and a scheduled GitHub Actions backup workflow.

## Architecture

- Supabase PostgreSQL for Marketplace data and workflow state.
- Supabase Edge Functions for the existing Store Bot and scheduled operations.
- Private Supabase Storage bucket for seller product files and book PDFs; a separate public-only bucket stores approved book cover images.
- RLS default-deny for private tables; service-role-only server operations.
- GitHub repository source under \`supabase/functions/\`, migrations under \`supabase/migrations/\`, and operational notes under \`docs/\`.

## Book publishing from Telegram

Use the existing private chat with `@THARIBOOKS_StoreBot` as an enabled Admin:

1. Send the original PDF as a file (up to 50 MB), then send `/addbook PRICE | TITLE | DESCRIPTION` if the PDF was sent separately. New books are stored as drafts.
2. Use `/book_pending` to review draft books.
3. Use `/book_publish BOOK_UUID` to publish an approved draft. The website catalogue refreshes from Supabase and displays it automatically.
4. Send the original cover image as a Telegram File with caption `/bookcover BOOK_UUID` (JPEG, PNG or WEBP, up to 5 MB). The cover is stored separately in the public cover bucket; the PDF remains private.

Only enabled Admins can upload or publish. Publishing a catalogue entry does not enable sales. See [Telegram book publishing guide](docs/telegram-book-publishing.md).

## Phase status

### Phase 1 — Build

Feature implementation is in place in the current source and deployed Store Bot. This does **not** mean every workflow has passed live end-to-end testing.

### Phase 2 — Test and fix

Still required:
- GitHub CI and deployment checks for the latest source.
- Telegram end-to-end checks for seller onboarding, product approval, Marketplace listing, orders, staff permissions, featured requests, support and emergency controls.
- Safe file-format/upload/retrieval checks.
- A real encrypted backup workflow run and artifact verification.
- A restore drill into a **new empty Supabase project only**.

The backup workflow requires these GitHub Actions repository secrets to be entered directly by the owner: \`SUPABASE_URL\`, \`SUPABASE_SERVICE_ROLE_KEY\`, \`SUPABASE_DATABASE_URL\`, and \`BACKUP_PASSPHRASE\`. Never send secret values in ChatGPT.

### Phase 3 — Operate and launch

Not started. Sales remain disabled until the owner explicitly approves launch after Phase 2.

## Public catalogue scope

The new React/Vite homepage is a read-only public catalogue backed by Supabase. It is separate from Telegram operations: sellers, Admin review, order/payment management and support continue through the existing Store Bot. Do not add website checkout, login, payment, order submission, or private PDF access unless the owner explicitly changes this scope.
