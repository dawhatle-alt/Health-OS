# Health OS

Health OS is a private personal health source-of-truth application. It consolidates Oura-style daily metrics, labs, vitals, medications, supplements, workouts, documents, imports, timeline events, and deterministic insights.

It is not for diagnosis or medical advice. It organizes personal data, tracks trends, preserves source evidence, and helps prepare better questions for clinicians.

## Stack

- Next.js App Router + TypeScript
- Material UI theme and responsive CSS for the health workspace
- Tailwind CSS available for utility styling
- Prisma ORM with PostgreSQL
- Supabase-ready database, auth, and storage hooks
- Interactive SVG trends, calendar-day comparisons and a canvas waveform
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

The signed-in area uses a shared account snapshot. Without `DATABASE_URL`, it displays a labeled, read-only demo. With a database, new accounts show empty states, and failed reads show a retry screen. Imports and dashboard reads belong to the signed-in Google account: the first sign-in creates a `User` row for that email, and each account only sees its own data. If you imported data earlier under the old `HEALTH_OS_OWNER_EMAIL` setting, it shows up automatically when you sign in with that same email. `prisma:seed` only touches the `demo@health-os.local` account, which nobody signs in as.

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

## Oura Credentials

Add future Oura credentials to `.env.local`:

```bash
OURA_CLIENT_ID=""
OURA_CLIENT_SECRET=""
OURA_PERSONAL_ACCESS_TOKEN_ENCRYPTED=""
TOKEN_ENCRYPTION_KEY=""
```

Tokens must never be exposed in the frontend. Store encrypted tokens server-side, decrypt only inside server routes/services, persist raw Oura payloads, and then normalize into `OuraDailySummary` and `HealthMetricDaily`.

## Using the workspace

- Today shows the latest recorded day. A readiness dial appears only with a score for that date. Weekly deltas require a reading exactly seven days earlier.
- Select a metric to open Trends. Choose a range, pick an end date and drag across the chart or use the arrow keys to inspect a day. Missing days stay blank.
- The menu searches sections and record titles. Timeline compares separate 30-day windows before and after each event, excluding the event itself. The counts indicate how much data is available.
- Labs groups results by exact marker and unit. Pins last during navigation. References are taken from the panel. Documents are metadata only.
- My progress saves user-entered targets in browser storage per account. Remove a target by clearing its field and saving. Visit summary supports local printing and PDF via the print dialog. Typed questions are not persisted.
- Import data reads CSV or JSON daily summaries. CSV headers include `date`, `readiness_score`, `sleep_score`, `sleep_hours`, `hrv_ms` and `resting_heart_rate`. Use YYYY-MM-DD calendar dates. There is no background Oura sync.
- Manual measurements are merged by calendar date, with the latest nonempty manual value taking precedence for each field. The snapshot loads up to 400 daily rows, 500 vitals, 500 workouts, 500 events, 200 documents and 100 imports. Older events may lack metric history.
- Run `npm test` for calendar, comparison, lab grouping and missing-data tests. Run `npm run lint`, `npm run typecheck` and `npm run build` before merging.

## API Routes

- `POST /api/records` adds one manual vital, workout, timeline event, lab result, medication or supplement to the signed-in account. Each manual lab entry creates a single-result panel.

- `GET /api/health-summary`: read-only summary with date-linked weekly comparisons and an explicit data source.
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
