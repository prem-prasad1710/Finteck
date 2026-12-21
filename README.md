# PaisaPilot

PaisaPilot is a personal-finance workspace built with Next.js, TypeScript, PostgreSQL, Recharts, and Lucide. The current full-stack slice includes account registration/sign-in, private transaction CRUD, an editable monthly finance profile, a deterministic Safe-to-Spend calculation, and a live monthly overview. Unauthenticated visitors can still explore the UI with illustrative sample data.

## Local setup

Requirements: Node.js 24+, PostgreSQL 15+, and `psql`.

1. Install packages and prepare local configuration:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Set `DATABASE_URL` to your local PostgreSQL database and generate an `AUTH_SECRET` with at least 32 random bytes, for example `openssl rand -base64 32`.
3. Create the tables and indexes:

   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000), create an account, and add your monthly income and commitments in **Settings** to use Safe to Spend.

The API is available under `/api`: `/api/auth/*`, `/api/transactions`, `/api/finance/overview`, `/api/finance/profile`, `/api/finance/safe-to-spend`, and `/api/health`.

## Verification

```bash
npm run lint
npm run test
npm run build
```

## Financial data and integrations

Account credentials are hashed with Node.js `scrypt`; signed sessions use an HTTP-only, same-site cookie. PostgreSQL records are scoped to the authenticated user, and financial mutations create audit records. Financial amounts are stored as PostgreSQL `numeric(14,2)` and calculations use integer paise to avoid floating-point arithmetic.

The monthly overview and transaction list use saved data after sign-in. Safe to Spend counts recorded Food, Transport, Shopping, Entertainment, Travel, and Other expenses as discretionary; the API returns its assumptions and excludes unrecorded spending. The remaining forecast, bills, goals, loans, simulator, and coach screens are still illustrative. No bank, payment, AI, Redis, or email provider is connected; those integrations require provider selection, credentials, operational safeguards, and separate implementation. Do not treat demo data or forecasts as financial advice.

For production, use HTTPS, a managed PostgreSQL deployment with backups and verified TLS, a high-entropy secret manager value for `AUTH_SECRET`, and deployment-level rate limiting and monitoring. The schema setup file is intended for a fresh local database; use versioned migrations for production upgrades.
