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

Never restore over the live THARI BOOKS project. Create a separate empty Supabase project first and verify its project reference. Ensure the private bucket thari-books-private exists there with the same 50 MB limit and PDF/JPEG/PNG/WebP MIME allowlist.

On a trusted computer with PostgreSQL client tools and OpenSSL:

1. Verify checksum: sha256sum -c <archive>.enc.sha256.
2. Decrypt: openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <archive>.enc -out restore.tar.gz (OpenSSL prompts for passphrase).
3. Extract: mkdir restore && tar -xzf restore.tar.gz -C restore.
4. Inspect restore/manifest.json and confirm the project and backup date.
5. Restore public schema into the new empty project's database: pg_restore --no-owner --no-acl --clean --if-exists --dbname="$NEW_DATABASE_URL" restore/public-schema.dump.
6. Upload every file under restore/storage/ to the new project's private thari-books-private bucket, preserving relative paths. Use the Supabase Storage dashboard or a trusted script with the new project's service key; never make the bucket public.
7. Recreate Edge Functions, secrets, Vault values, cron jobs, Auth configuration/users, Telegram webhook and provider integrations from separately protected records. Do not copy old secrets into GitHub.
8. Verify RLS, bucket privacy, Admin access, order records, PDF downloads, webhook configuration and monitoring before considering recovery complete.

Do not enable Sales on the restored project until a full test and explicit owner approval. Keep the original production project untouched during the restore drill.

## Important

A database dump does not include Storage object bytes. This workflow exports the private bucket separately. Supabase Free does not provide automatic daily database backups; use this export workflow and retain independent copies.
