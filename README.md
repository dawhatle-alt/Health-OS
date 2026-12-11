# Health OS

Health OS is a private personal health source-of-truth application. It consolidates Oura-style daily metrics, labs, vitals, medications, supplements, workouts, documents, imports, timeline events, and deterministic insights.

It is not for diagnosis or medical advice. It organizes personal data, tracks trends, preserves source evidence, and helps prepare better questions for clinicians.

## Stack

- Next.js App Router + TypeScript
- Material UI with a premium admin-dashboard layout
- Tailwind CSS available for utility styling
- Prisma ORM with PostgreSQL
- Supabase-ready database, auth, and storage hooks
- Recharts for dashboard visualization
- Zod for import and upload validation
- NextAuth (Google sign-in) with an email allowlist

## Getting Started

```bash
npm install
cp .env.example .env.local
npm run prisma:generate
npm run dev
```

Open `http://localhost:3000/dashboard`. You will be sent to `/signin` first.

## Authentication

Every page and API route requires sign-in with an allowlisted Google account. Only `/signin` and NextAuth's own `/api/auth/*` routes are public.

1. In Google Cloud Console, open APIs & Services > Credentials and create an OAuth client ID of type "Web application".
2. Add the authorized redirect URI `http://localhost:3000/api/auth/callback/google` (and `https://<your-domain>/api/auth/callback/google` for production).
3. Fill in `.env.local`:

```bash
NEXTAUTH_SECRET="$(openssl rand -base64 32)"
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
ALLOWED_EMAILS="you@example.com"
```

`ALLOWED_EMAILS` is a comma-separated list. If it is empty, nobody can sign in. Only verified Google emails are accepted, and sessions last 12 hours.

Protection is layered: `src/proxy.ts` redirects signed-out page requests to `/signin` and returns `401` for API requests, and each API route also checks the session on the server with `requireApiSession()`. New API routes should call it too.

## Database

Set `DATABASE_URL` in `.env.local`, then run:

```bash
npm run prisma:migrate
npm run prisma:seed
```

The dashboard reads `HealthMetricDaily` from the database and falls back to the bundled demo data when `DATABASE_URL` is unset, the database can't be reached, or there are no rows yet. Imports and dashboard reads belong to the signed-in Google account: the first sign-in creates a `User` row for that email, and each account only sees its own data. If you imported data earlier under the old `HEALTH_OS_OWNER_EMAIL` setting, it shows up automatically when you sign in with that same email. `prisma:seed` only touches the `demo@health-os.local` account, which nobody signs in as.

The Prisma schema includes:

- User
- HealthMetricDaily
- OuraDailySummary
- LabPanel and LabResult
- VitalMeasurement
- Medication and Supplement
- Workout
- HealthDocument
- HealthEvent
- SymptomLog
- NutritionLog
- Insight
- DataImport
- SourceReference

## Deploying to Vercel

The `postinstall` script runs `prisma generate`, so Vercel builds a fresh Prisma client on every deploy. Set these in the Vercel project's environment variables:

- `DATABASE_URL`: the Supabase pooled connection string (port 6543) with `?pgbouncer=true&connection_limit=1` on the end, so serverless functions don't run out of connections.
- `NEXTAUTH_SECRET`, `NEXTAUTH_URL` (the production URL), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS`.

The Google OAuth client needs `<NEXTAUTH_URL>/api/auth/callback/google` as an authorized redirect URI.

## Oura sync

Health OS connects to Oura with OAuth2 (Oura API v2). On the **Oura** page, **Connect Oura** sends you to Oura's consent screen; after you approve, the app imports your full Oura history (newest first, 90 days per step, resuming where it stopped) and then a Vercel Cron job (`vercel.json`, daily at 14:00 UTC) re-syncs at least the last 7 days every morning. **Sync now** runs a sync on demand.

Setup:

1. Create an app at https://developer.ouraring.com (My Applications). Redirect URI: `<NEXTAUTH_URL>/api/oura/callback`.
2. Set `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`) and `CRON_SECRET` (`openssl rand -hex 32`).
3. Apply `supabase/migrations/20261211_add_oura_connection.sql` (or `prisma db push` locally).

How it works:

- Tokens live in `OuraConnection`, AES-256-GCM encrypted with `TOKEN_ENCRYPTION_KEY`, and never reach the browser. Oura refresh tokens are single use, so refreshes happen under a row lock and the new refresh token is saved immediately. If Oura rejects it, the connection is marked `needs_reconnect` and the page shows **Reconnect Oura**.
- Each day merges `daily_sleep`, `daily_readiness`, `daily_activity`, `daily_stress`, `sleep` and `workout` into `OuraDailySummary` (raw payload kept, minus the large per-minute series) and `HealthMetricDaily` (sleep/readiness/activity scores, HRV, lowest heart rate, breathing rate, temperature deviation, sleep hours, steps, active calories). Values you entered yourself, like weight, are never overwritten.
- `/api/cron/oura-sync` is public to the sign-in proxy but requires `Authorization: Bearer $CRON_SECRET`.

## API Routes

- `GET /api/health-summary`: read-only AI-ready summary with source-linked deterministic insights.
- `GET /api/oura/connect`, `GET /api/oura/callback`: Oura OAuth sign-in.
- `GET /api/oura/status`, `POST /api/oura/sync`, `POST /api/oura/disconnect`: connection status, sync now, disconnect (keeps data).
- `GET /api/cron/oura-sync`: daily sync for Vercel Cron (CRON_SECRET).
- `POST /api/oura/import`: validates Oura JSON rows (one object or an array) and upserts them into `OuraDailySummary` and `HealthMetricDaily`, one row per day. Re-importing a day updates it. Each call is logged in `DataImport`.
- `POST /api/documents/upload`: validates document metadata and returns the private storage target shape.

## Security Notes

- All pages and API routes require an allowlisted Google sign-in (see Authentication).
- Keep Supabase service keys and Oura tokens server-side only.
- Encrypt sensitive tokens with `TOKEN_ENCRYPTION_KEY`.
- Store PDFs, CSVs, and images in private storage buckets.
- Preserve source references for every insight.
- Avoid medical conclusions; cite underlying records.

## Demo Data

The app ships with realistic demo data in `src/lib/demo-data.ts`:

- 90 days of Oura-style daily metrics
- 12 months of weight data
- Blood pressure readings
- 3 lab panels with common markers
- Medications and supplements
- Workouts and recovery scores
- Health documents and import history
- Timeline events
- Rule-based insights
