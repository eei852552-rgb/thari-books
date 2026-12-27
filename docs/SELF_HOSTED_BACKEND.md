# NEXORA E-BOOK — Self-hosted backend

This project uses its own Express + tRPC backend and a MySQL database. It does not depend on Supabase.

## Included in the repository

- Public tRPC mutation `orders.create` creates a pending WavePay order.
- Admin-only procedures list orders and update payment/delivery status.
- The `/admin` page is included in the website.
- Docker Compose runs the Node.js app and MySQL with a persistent named volume.
- Database initialization creates the existing users table and new orders table.

## Important: deployment is not live yet

The GitHub Pages site is static and cannot execute the API. These Docker files prepare the app for a self-managed Linux VM. The API is not public until a server is provisioned, private environment variables are configured, and the containers are started.

## Server requirements

- Ubuntu 22.04/24.04 or another supported Linux distribution.
- Docker Engine and Docker Compose plugin.
- Public IP address.
- A domain name and HTTPS before sending login credentials or using the admin area publicly.

## Deploy with Docker Compose

1. Install Docker Engine and the Compose plugin on the VM.
2. Clone this repository on the server.
3. Copy `.env.server.example` to `.env`.
4. Replace both MySQL passwords with long, unique random values. Keep the real `.env` private and never commit it.
5. Start the stack:

```bash
docker compose up -d --build
```

6. Check service health:

```bash
docker compose ps
curl http://127.0.0.1:3000/api/health
```

The first boot initializes MySQL from SQL files mounted under `/docker-entrypoint-initdb.d`. MySQL only runs these initialization scripts when its data directory is empty.

## Database persistence and backups

MySQL data is stored in the Docker named volume `mysql_data`, so container recreation does not delete the database. Back up the database regularly:

```bash
docker compose exec -T db sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > nexora-backup.sql
```

Keep backups outside the VM as well. Never delete the `mysql_data` volume while troubleshooting.

## Existing environment variables

The Compose file reads database credentials from `.env`. Existing platform OAuth integration values can be configured in the same private file. Admin order procedures still require a valid authenticated admin account; a separate NEXORA-owned admin login has not yet been implemented.

## Remaining application work

- Connect the public book purchase buttons to `orders.create` and collect buyer details.
- Implement an independent NEXORA admin login with secure session cookies and rate limiting.
- Ensure admin order procedures use that independent admin identity.
- Implement protected PDF delivery; never publish paid PDF URLs in static website assets.
- Add HTTPS and a domain in front of the app before using it for real customers.

## Payment and security rules

- New orders always start as `pending_payment`. A buyer-submitted transaction ID does not prove payment.
- Manually verify WavePay receipts before setting an order to `paid` or `fulfilled`.
- Never store payment PINs, passwords, or full payment account credentials in order records.
- The MySQL port is not published to the public internet; only the app connects through the private Docker network.
