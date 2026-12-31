# THARI BOOKS — Phase Checklist

## Phase 1 — Build

- [x] Telegram-first operating model using the existing \`@THARIBOOKS_StoreBot\`.
- [x] Bot registry aligned: Store Bot execution enabled; dormant Admin/Catalog/Marketing/Quality/Nova webhooks fail closed when registry execution is disabled.
- [x] Seller registration, rights confirmation, Admin approval and seller package state.
- [x] FREE/VIP/PREMIUM/BUSINESS package limits and 7-day post-approval trial.
- [x] WavePay-only seller subscription payment workflow with manual Admin receipt verification.
- [x] 0% Marketplace commission; buyer payments go directly to sellers.
- [x] Product listing, cover images and private file storage for PDF, EPUB, DOCX, XLSX, PPTX, ZIP, RAR, MP3, M4A, WAV, MP4 and TXT (20 MB maximum per file).
- [x] Seller-only original file retrieval using \`/product_file PRODUCT_UUID\`.
- [x] Admin product approval before public visibility.
- [x] Approved-product channel autopost and Telegram Marketplace listing.
- [x] Marketplace order lifecycle, seller notifications and order event history.
- [x] BUSINESS staff management (maximum 3; order-manager permissions only).
- [x] BUSINESS brand profile fields and public product-detail display.
- [x] BUSINESS advanced reports; PREMIUM/BUSINESS seller reports and customer records.
- [x] PREMIUM/BUSINESS featured requests, Admin approval/rejection and plan priority.
- [x] Seller promotion quotas and AI assistance.
- [x] Support requests, complaints, suggestions, Admin replies and resolution tracking.
- [x] Incident reporting, emergency controls and system-health notifications.
- [x] Encrypted backup/restore scripts and GitHub Actions workflow code.
- [x] AI E-book worker hard-disabled and daily E-book scheduler converted to a no-op; existing queue records retained.
- [x] Operational documentation and source tracking under \`supabase/\` and \`docs/\`.

## Phase 2 — Test and fix (pending)

- [ ] Confirm latest GitHub CI and deployment workflows pass.
- [ ] Verify Telegram seller registration, approval, plan expiry and package limits.
- [ ] Verify all supported file formats, 20 MB limits, private storage and seller-only file retrieval.
- [ ] Verify Admin product approval, public Marketplace visibility and channel autopost.
- [ ] Verify buyer/seller order transitions and audit events.
- [ ] Verify staff access, three-person limit, expiry guard and inability to verify payments.
- [ ] Verify branded store details, advanced reports and featured-product priority.
- [ ] Verify support, Admin replies, incidents, emergency controls and system-health notifications.
- [ ] Add the four required GitHub Actions secrets directly in GitHub (never share values in chat).
- [ ] Run the encrypted backup workflow and verify the encrypted artifact and SHA-256 sidecar.
- [ ] Complete a restore drill into a new empty Supabase project only.
- [ ] Record outcomes and fix any failures before Phase 3.

## Phase 3 — Operate and launch (not approved yet)

- [ ] Keep \`sales_enabled=false\` until the owner explicitly approves launch.
- [ ] Confirm seller readiness, payment instructions and Admin review coverage.
- [ ] Obtain explicit owner approval before enabling sales.
- [ ] Begin operations only after Phase 2 passes.

## Important status

Phase 1 feature code has been implemented and deployed, but Phase 2 verification is not complete. No live backup artifact or restore drill is currently confirmed. Sales remain closed.
