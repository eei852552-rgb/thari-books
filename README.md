# NEXORA E-BOOK

A Burmese-first digital publishing catalogue built on the existing THARI BOOKS repository. The site is being evolved in place; the repository and existing reader content are retained.

## Publishing model

- NEXORA original titles.
- Partner-author titles, added only after written distribution permission is confirmed.
- Clearly labelled public-domain and free external reading sources.
- Telegram-assisted manual ordering and WavePay payment verification for paid titles.
- Author partnership enquiries through the existing Telegram contact.

## Current implementation notes

- The current frontend is a static React/Vite application.
- Book catalogue metadata is maintained in `client/src/data/openBooks.ts`.
- Existing book reader content, covers, progress-saving behaviour and WavePay QR asset are retained.
- Catalogue filters distinguish NEXORA originals, partner-author books and free sources.
- Partner titles are not listed until an authorised title is supplied.
- Orders and payment checks are manual. There is no automatic payment gateway, secure customer library, file-delivery backend or admin dashboard yet.
- Do not upload or distribute third-party book files without explicit rights and distribution permission.

## Local development

```bash
pnpm install --frozen-lockfile
pnpm dev:static
```

Build and type-check:

```bash
pnpm build:static
pnpm check
```
