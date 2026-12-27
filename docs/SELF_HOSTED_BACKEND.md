# NEXORA E-BOOK — Self-hosted backend setup

This project uses its own Express + tRPC backend and a MySQL-compatible database. It does not depend on Supabase.

## Current state

- `POST-style` tRPC mutation: `orders.create` stores a pending WavePay order.
- Admin-only tRPC query: `orders.adminList`.
- Admin-only tRPC mutation: `orders.adminUpdate`.
- SQL schema: `drizzle/manual/0001_create_orders.sql`.
- The existing GitHub Pages deployment is static. It cannot execute the API.
- The API is not public until the Node server and database are deployed.

## Database setup

Provision a private MySQL 8-compatible database on the server you control. Do not expose the database port to the public internet. Create a dedicated database and application user with access only to that database.

Apply the migration using a database console or a private administrative connection:

```sql
mysql -h YOUR_DB_HOST -u YOUR_DB_USER -p YOUR_DATABASE < drizzle/manual/0001_create_orders.sql
```

Keep database credentials out of GitHub source files and public client code.

## Server environment

Configure these values in the hosting provider's private environment/secret settings:

- `NODE_ENV=production`
- `PORT` (the port required by the host)
- `DATABASE_URL` (private MySQL connection string)
- `MANUS_PROJECT_ID`, `MANUS_JWT_SECRET`, `MANUS_OAUTH_API_URL`, `MANUS_API_URL`, and `MANUS_API_KEY` for the repository's existing platform OAuth/session integration.
- `OWNER_OPEN_ID` for the existing admin-role assignment.

The current admin procedures rely on the existing authenticated user role. A separate NEXORA-owned admin login has not been implemented yet; do not assume the admin dashboard is ready.

## Build and run

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm start
```

The deployed Node application should serve both the built website and `/api/trpc` from the same origin. The current GitHub Pages URL is only the static catalogue until the website is moved to that Node host or configured with a separately secured API origin.

## Safety notes

- An order starts as `pending_payment`. Never mark it paid automatically based only on a buyer-submitted transaction ID.
- Verify WavePay receipts manually before changing an order to `paid` or `fulfilled`.
- Do not store payment PINs, passwords, or full payment account credentials in order records.
- Do not expose private PDF file URLs from the static website. Protected file delivery must be implemented before claiming paid downloads are secure.
