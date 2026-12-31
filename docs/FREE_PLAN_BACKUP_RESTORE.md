# THARI BOOKS — Free Plan Backup & Restore

## Scope and limitations

This workflow is a weekly encrypted export, not Supabase-managed automatic backups. It backs up:
- PostgreSQL public schema (schema + data) using pg_dump.
- Every object in the private thari-books-private Storage bucket.
- A manifest and SHA-256 checksum.

It deliberately does not export Supabase-managed auth/storage schemas, users/sessions, Vault secrets, Edge Function secrets, Telegram bot tokens, or project configuration. Those must be recreated separately during disaster recovery. Never put secrets in this repository.

The repository is public. Backup artifacts are encrypted before upload; the passphrase is stored only as a GitHub Actions secret. Artifacts are temporary (7-day retention) and GitHub Free artifact storage is limited. Download each successful artifact and keep an additional offline copy in a safe place. This is not a long-term off-site archive.

## One-time setup

In GitHub: thari-books → Settings → Secrets and variables → Actions → New repository secret. Add these four secrets (never send their values in Telegram or ChatGPT):

1. SUPABASE_URL — Project URL.
2. SUPABASE_SERVICE_ROLE_KEY — Supabase service-role/secret key.
3. SUPABASE_DATABASE_URL — PostgreSQL connection URI. Prefer Supabase Session Pooler if direct IPv6 connection is unavailable. URL-encode special characters in the password.
4. BACKUP_PASSPHRASE — long unique passphrase (at least 32 random characters). Store it safely offline; without it the backup cannot be decrypted.

Do not use a database password as the backup passphrase. Do not expose the service key in workflow logs, code, issues, or chat.

Then open Actions → THARI BOOKS Free Plan Backup → Run workflow. Confirm the run succeeds. A scheduled weekly run is already defined; until all four secrets exist it safely skips without accessing data.

## Backup verification

- Confirm the workflow run succeeded.
- Download the encrypted artifact and its .sha256 file.
- Verify locally with sha256sum -c <archive>.enc.sha256.
- Keep the archive and passphrase in separate safe locations.
- Workflow success verifies export and encryption completed; a real restore drill is still required.

## Restore procedure — NEW EMPTY PROJECT ONLY

Never restore over the live THARI BOOKS project. Create a separate empty Supabase project first and verify its project reference. Do not pause, delete, or overwrite the production project. Ensure you have PostgreSQL client tools and OpenSSL installed.

1. Download the encrypted artifact and checksum; verify with sha256sum -c <archive>.enc.sha256. The restore script also requires the matching `.sha256` sidecar and verifies it before decryption.
2. Create a separate, empty Supabase project on an allowed free slot. Note that the Free organization has a limit on active projects; do not create a paid project or exceed plan limits.
3. Set environment variables locally: RESTORE_DATABASE_URL, RESTORE_SUPABASE_URL, RESTORE_SERVICE_ROLE_KEY, BACKUP_PASSPHRASE, and RESTORE_CONFIRM=RESTORE_TO_NEW_EMPTY_PROJECT. Never put these values in this repository or chat.
4. Run: python3 scripts/free-plan-restore.py <archive>.enc
5. The restore script verifies SHA-256 before decryption, rejects unsafe archive paths and links, refuses a target with existing public tables or bucket objects, restores the public schema and uploads files to a private bucket.
6. Recreate Edge Functions, secrets, Vault values, cron jobs, Auth configuration/users, Telegram webhook and provider integrations from separately protected records.
7. Verify RLS, bucket privacy, Admin access, order records, PDF downloads, webhook configuration and monitoring before considering recovery complete.

Do not enable Sales on the restored project until a full test and explicit owner approval. Keep the original production project untouched during the restore drill.

## Important

A database dump does not include Storage object bytes. This workflow exports the private bucket separately. Supabase Free does not provide automatic daily database backups; use this export workflow and retain independent copies. This is not a tested recovery until a restore drill succeeds.
