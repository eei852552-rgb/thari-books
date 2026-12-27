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
- A custom Express/tRPC order API and MySQL `orders` schema are now in the repository. Public order creation records a pending order; admin-only procedures list orders and update payment/delivery status.
- The order API is not live until the custom Node server and MySQL database are deployed and configured. The GitHub Pages site remains static and cannot run the API.
- Payment checks remain manual. No automatic payment gateway, secure customer library or protected PDF delivery is implemented yet.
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
