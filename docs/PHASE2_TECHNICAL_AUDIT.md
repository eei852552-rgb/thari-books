# THARI BOOKS — Phase 2-A Technical Audit

**Audit date:** 2026-12-31  
**Phase:** Phase 2 — split into 2-A (technical audit/fixes) and 2-B (owner hands-on tests)  
**Status:** Phase 2-A in progress; not launch-ready.

## Safety boundaries kept

- `sales_enabled=false` remains in force.
- No real buyer payment, seller subscription payment, order, or product test data was created.
- No production rows were deleted.
- No new Telegram bot was created and no bot token was rotated.
- AI E-book generation remains disabled.
- Website publishing was skipped; Telegram remains the customer-facing channel.

## PASS — verified

### Database security
- All 43 public base tables have RLS enabled.
- No public-schema table grants were found for `anon` or `authenticated`.
- All 25 public SECURITY DEFINER functions are executable by `service_role`; none are executable by `anon` or `authenticated`.
- The private Storage bucket remains private.
- Security Advisor reported no warning/critical findings. Its RLS-enabled/no-policy findings are informational and represent default-deny tables, not public access.

### Marketplace rules
- Sales gate remains closed.
- Marketplace order creation checks the sales gate and requires an approved product and approved seller.
- Buyer payment is recorded as direct-to-seller; the platform does not collect or hold buyer funds.
- Seller subscription verification checks an enabled Admin, submitted payment, unique transaction reference, approved seller, and exact plan amount.
- Digital delivery requires a verified payment and the seller who owns the order.
- Business staff management requires an active Business plan and limits active staff to three order managers.
- Marketplace channel autopost selects approved products; book autopost selects published books; promotion scheduler selects scheduled promotions.
- Existing live data counts at audit time: 0 Marketplace products, 0 Marketplace orders, 0 seller subscription payments; 6 legacy E-book orders, 0 paid, 0 verified payments; 0 open support tickets.

### Package configuration
- FREE: 0 MMK/month, 3 product listings, 0 monthly ads.
- VIP: 10,000 MMK/month, 10 listings, 0 monthly ads.
- PREMIUM: 20,000 MMK/month, 50 listings, 4 monthly ads.
- BUSINESS: 35,000 MMK/month, 200 listings, 12 monthly ads.
- Corrected VIP `feature_matrix.monthly_ads` from 1 to 0 in production and added the matching migration to the repository.

### Bot and worker safeguards
- `store_bot` is the primary customer-facing bot.
- `pdf_ocr_bot` is marked as an internal monitor/read-only worker; customer messaging, channel posting, sales, and payment actions are disabled for it.
- Other registry bots remain planned with execution disabled.
- Secondary scheduled functions check the Store Bot registry execution guard.
- AI E-book worker is hard-disabled and the daily AI E-book cron is inactive.

### System monitor and operational events
- Found the monitor's event insert used invalid Department/Bot references and a severity value rejected by the database constraint.
- Added the valid `security_tech` department and `store_bot` code in the monitor.
- Expanded the operational-event severity constraint to include `error`.
- Deployed `thari-system-monitor` version 9. Its 2026-12-31 17:30 UTC scheduled run succeeded; no new monitor HTTP 400 error was logged after the fix.
- Corrected the Store Bot operational-event writer to use valid Department/Bot references.
- Store Bot `/preflight` now checks the VIP ad entitlement and private-bucket MIME allowlist; deployed `thari-telegram-webhook` version 149.
- The earlier `.catch is not a function` logs came from an older Store Bot deployment (versions 130–134); no recurrence was observed in the current post-deployment log window.

### Database performance
- Added indexes for 12 previously unindexed foreign-key columns.
- Database Advisor no longer reports unindexed foreign keys.
- Remaining unused-index findings are informational; do not remove indexes without workload evidence.

### CI and repository
- The validation workflow completed successfully, including TypeScript check, automated tests, static build, and backup/restore Python syntax check.
- Website artifact upload/deployment was skipped as intended.
- The main CI workflow had completed TypeScript, Python syntax, static build and asset checks; Docker image build was still running at the time of this report.
- CI currently tests the Node/static application and the two existing Vitest files; it does not run Deno/Edge Function integration tests.

## BLOCKED — requires a Storage API / Dashboard change

The production bucket `thari-books-private` is private and has a 50 MiB bucket limit, but its current MIME allowlist is only:
- `application/pdf`
- `image/jpeg`
- `image/png`
- `image/webp`

The Marketplace upload code accepts PDF, EPUB, DOCX, XLSX, PPTX, ZIP, RAR, MP3, M4A, WAV, MP4, and TXT (20 MiB per product file). The bucket currently rejects the non-PDF/non-image types even though the application accepts them.

Do not change the bucket through direct SQL. Update it through Supabase Storage API / Dashboard, keep it private, keep the 50 MiB bucket limit (legacy admin PDF upload uses the larger bucket limit), and add the MIME types used by the Marketplace uploader:
- `application/epub+zip`
- `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
- `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- `application/vnd.openxmlformats-officedocument.presentationml.presentation`
- `application/zip`
- `application/vnd.rar`
- `audio/mpeg`
- `audio/mp4`
- `audio/wav`
- `video/mp4`
- `text/plain`

Keep the existing PDF and image MIME types. The Store Bot `/preflight` command will report this mismatch until the bucket is updated.

## NOT RUN — owner / isolated-environment tests required

- Real Telegram buyer/seller end-to-end flows.
- Real file uploads and download delivery for every supported file type.
- Real WavePay transfer and manual Admin verification.
- Full support ticket submission/reply/resolution using a test account.
- Emergency recovery drill.
- Actual encrypted backup artifact and restore drill.

No backup workflow run/artifact was found. The weekly backup workflow requires the four GitHub Actions secrets documented in `docs/FREE_PLAN_BACKUP_RESTORE.md`. Never send those secret values in chat. A restore drill must use a separate empty Supabase project only.

## Phase 2-B — owner hands-on read-only checks

Run these in the existing `@THARIBOOKS_StoreBot` and share the returned text/screenshots:

1. `/ping` — should return PONG.
2. `/preflight` — check Database, Packages, System Monitor and Sales Gate; Storage is expected to show CHECK until its MIME allowlist is updated.
3. `/system_health` and `/system_events` — read-only operational status.
4. `/plans` and `/my_plan` — verify package display and the corrected VIP ad quota.
5. `/emergency_status` and `/backup_status` — read-only safety/backup status.
6. `/support_pending` — Admin-only, read-only support queue check.

Do not run `/emergency_on`, `/emergency_off`, `/backup_record`, payment-verification commands, or live order commands during this read-only pass. Do not open Sales or create production test orders. File-upload testing should wait until the bucket allowlist is corrected and a safe test account/path is agreed.

## Exit criteria for Phase 2

Phase 2 is not complete until the Storage MIME configuration is corrected, the owner completes the safe hands-on checks, the remaining live tests are either completed in an isolated environment or explicitly deferred, and a real backup/restore drill is verified.
