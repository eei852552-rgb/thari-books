# THARI BOOKS — Guarded AI self-repair

## What it does

The `THARI BOOKS guarded AI self-repair` GitHub Actions workflow runs daily at 20:15 Myanmar time and can also be started manually. It runs the repository's type check, tests, static build, and Deno checks for the two operational Edge Functions.

If checks fail, it sends a bounded tail of the diagnostic output to Gemini and asks for the smallest safe unified diff. The proposal is restricted to application source and tests. The workflow rejects out-of-scope paths, deletes, renames, large patches, and any proposal that fails the complete validation suite. A successful proposal is pushed to a new branch and opened as a **draft pull request**.

## Required setup

The repository owner must add a GitHub Actions repository secret named `GEMINI_API_KEY`. The key previously added to Supabase Edge Function Secrets is not automatically available to GitHub Actions. Never paste the key into chat or commit it to the repository.

The workflow uses the repository-scoped `GITHUB_TOKEN` with `contents: write` and `pull-requests: write` so it can create a branch and draft PR. It does not require a personal access token.

## Safety boundaries

- No automatic merge, production deployment, database migration, or schema change.
- No changes to workflow files, deployment configuration, payment logic, sales gates, book publishing controls, PDF content, bot tokens, or permissions.
- AI output and CI logs are treated as untrusted input.
- Only allowlisted source paths may be changed; every patch must pass all configured checks before a PR is opened.
- A human/CEO must review and approve the draft PR. Existing manual Pages publishing remains unchanged.

This is a guarded proposal-and-review system, not unrestricted self-modifying production software. If the model cannot identify a safe fix, it makes no changes.
