# PaisaPilot

PaisaPilot is a personal-finance workspace built with Next.js, TypeScript, PostgreSQL, Recharts, and Lucide. It includes account registration/sign-in, private transaction management, a saved monthly finance profile, deterministic Safe-to-Spend and forecast calculations, savings goals, recurring payment tracking, debt repayment estimates, purchase scenarios, account export/deletion, and an optional server-side AI coach. Unauthenticated visitors can explore the UI with illustrative sample data; personal workspaces require sign-in.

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

The API is available under `/api`: `/api/auth/*`, `/api/transactions` (including CSV import/export), `/api/finance/overview`, `/api/finance/profile`, `/api/finance/safe-to-spend`, `/api/finance/forecast`, `/api/finance/{goals,bills,loans,scenarios}`, `/api/account`, `/api/coach`, and `/api/health`. Finance resources are scoped to the signed-in user and create audit records for mutations.

## Verification

```bash
npm run lint
npm run test
npm run build
```

## Financial data and integrations

Account credentials are hashed with Node.js `scrypt`; signed sessions use an HTTP-only, same-site cookie. PostgreSQL records are scoped to the authenticated user, and financial mutations create audit records. Financial amounts are stored as PostgreSQL `numeric(14,2)` and calculations use integer paise to avoid floating-point arithmetic.

Financial amounts are validated and calculated using integer paise. Safe to Spend counts recorded Food, Transport, Shopping, Entertainment, Travel, and Other expenses as discretionary; it returns its assumptions and excludes unrecorded spending. Forecasts use the saved profile and transaction history and disclose their assumptions. Goal progress, loan payoff, and EMI estimates are deterministic estimates, not lender quotes or financial advice.

Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`) in the server environment to enable the AI coach. Without a key, the coach reports that it is unavailable; it does not invent a response. No bank-data, payment, Redis, email, notification-delivery, or family-sharing provider is connected. These require provider selection, credentials, consent flows, operational safeguards, and additional implementation. The app does not initiate payments or claim to have access to bank data.

For production, use HTTPS, a managed PostgreSQL deployment with backups and verified TLS, a high-entropy secret-manager value for `AUTH_SECRET`, and deployment-level rate limiting and monitoring. The schema setup file is intended for a fresh local database; use versioned migrations for production upgrades.
