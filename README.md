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

Health records and account APIs require sign-in with an allowlisted Google account. The sign-in page, NextAuth routes, `/privacy` and `/terms` are public. The scheduled job at `/api/cron/oura-sync` requires its own bearer secret.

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

Protection is layered: `src/proxy.ts` redirects signed-out page requests to `/signin` and returns `401` for API requests, and account APIs also check the session on the server with `requireApiSession()`.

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
- OuraConnection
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

The Oura page in the Records menu supports both file imports and a connected account. Demo mode stays read-only.

1. Register the exact redirect URI `<NEXTAUTH_URL>/api/oura/callback` in the [Oura app settings](https://developer.ouraring.com). If you set `OURA_REDIRECT_URI`, register that exact URL instead.
2. Configure `OURA_CLIENT_ID` and `OURA_CLIENT_SECRET` on the server. If missing, generate a persistent `TOKEN_ENCRYPTION_KEY` with `openssl rand -base64 32` and a separate `CRON_SECRET` with `openssl rand -hex 32`. Keep the encryption key stable so stored tokens remain readable.
3. Verify that the database has the `OuraConnection` table. Apply `supabase/migrations/20261211_add_oura_connection.sql` only if the migration has not already run. Deploy the updated app with these settings.
4. Sign in to Health OS and choose **Records → Oura → Connect Oura**. Approve access in Oura. History imports newest first in batches of up to 90 days. Keeping the page open lets it continue. The database retains imported history beyond the dashboard's recent snapshot.

Vercel Cron runs at 14:00 UTC daily. It resumes unfinished imports or refreshes at least seven recent days. **Sync now** runs on demand. **Disconnect** removes the saved tokens and retains imported records.

The server encrypts tokens with AES-256-GCM and serializes refreshes with a database row lock. The sync saves Oura summaries and workout counts in `OuraDailySummary` and daily metrics including sleep hours, steps and active calories in `HealthMetricDaily`. Large time series are omitted from the stored payload. Manual vitals retain their display precedence.

## Using the workspace

- Today shows the latest recorded day. A readiness dial appears only with a score for that date. Weekly deltas require a reading exactly seven days earlier.
- Select a metric to open Trends. Choose a range, pick an end date and drag across the chart or use the arrow keys to inspect a day. Missing days stay blank.
- The menu searches sections and record titles. Timeline compares separate 30-day windows before and after each event, excluding the event itself. The counts indicate how much data is available.
- Labs groups results by exact marker and unit. Pins last during navigation. References are taken from the panel. The lab form supports multiple markers, reviewed CSV entry and one optional report per panel.
- My progress saves weight, sleep and workout targets in browser storage per account. Remove a target by clearing its field and saving. Visit summary supports local printing and PDF via the print dialog. Typed questions are not persisted.
- Import data reads CSV or JSON daily summaries. CSV headers include `date`, `readiness_score`, `sleep_score`, `sleep_hours`, `hrv_ms` and `resting_heart_rate`. Use YYYY-MM-DD calendar dates.
- Vitals are merged by calendar date. Blood pressure uses the mean of paired readings for each day. Weight, resting heart rate and sleep use the latest nonempty manual value. The snapshot includes all vitals and up to 400 daily rows, 500 workouts, 500 events, 200 documents and 100 imports. Older events may lack metric history.
- Run `npm test` for calendar, comparison, lab grouping, access and Oura import tests. Run `npm run lint`, `npm run typecheck` and `npm run build` before merging.

## API Routes

- `POST /api/records` adds one manual vital, workout, timeline event, lab result, medication or supplement to the signed-in account. Each manual lab entry creates a single-result panel.

- `GET /api/health-summary`: read-only summary with date-linked weekly comparisons and an explicit data source.
- `GET /api/oura/connect` and `GET /api/oura/callback` start and complete Oura authorization.
- `GET /api/oura/status`, `POST /api/oura/sync` and `POST /api/oura/disconnect` manage the signed-in user's connection.
- `GET /api/cron/oura-sync` runs scheduled sync with `Authorization: Bearer $CRON_SECRET`.
- `POST /api/oura/import`: validates Oura JSON rows (one object or an array) and upserts them into `OuraDailySummary` and `HealthMetricDaily`, one row per day. Re-importing a day updates it. Each call is logged in `DataImport`.
- `POST /api/documents/upload`: accepts authenticated multipart records with a file, like the record form.

## Security Notes

- Account pages and user data APIs require an allowlisted Google sign-in (see Authentication).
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

## Health journal

Apply `supabase/migrations/20261217_health_journal.sql` once before deploying this release on an existing database. It adds optional nutrition columns, a private attachment payload and workout link, and a server-only assistant settings table. Keep the existing database roles and RLS enabled. No public bucket is needed.

- **Labs** accepts 1–120 numeric markers per panel. Use CSV headers `testName,value,unit,referenceText,status`. The final two columns are optional. Review values and units before saving. A PDF attached to a panel is a reference copy.
- **Food** records the amount eaten and the nutrients for that portion. Unknown values stay blank. Use Edit to correct a record or Log again to reuse a meal.
- **Workouts** accepts camera capture or a photo from the library. Browsers must be able to decode the photo. A screenshot works when a device cannot open a HEIC file. JPEG and PDF payloads are limited to 3 MB per record. The photo and workout commit together. An original camera photo is resized and re-encoded before upload.
- **Ask** uses the OpenAI Responses API with gpt-4.1-mini and storage disabled. Save a dedicated personal key in the signed-in app (requires the existing persistent TOKEN_ENCRYPTION_KEY), or set OPENAI_API_KEY on the server. Personal keys take precedence. API access is optional. Each question or photo requires review before transmission. Each account is limited to 60 attempts per UTC day. AI has no tools or database write access. Always verify drafts before saving.
- **Vault** streams a ZIP containing linked Markdown notes for the full account history, with attachments by choice. Extract the archive and open the parent of the Health OS folder as a vault. Keep handwritten notes in a separate Personal folder. This is a one-way snapshot. Downloaded files are private and unencrypted.

Run `npm test` for the original tests and journal tests. Test with two accounts when available, checking document isolation, upload errors, encrypted settings, preview cancellation, and ZIP extraction. Avoid real health records in fixtures or CI.

## Blood pressure

Apply `supabase/migrations/20261217_blood_pressure.sql` before deploying and regenerate Prisma. Open **Records → Blood pressure** to add, correct or import readings. The authenticated `POST /api/blood-pressure` endpoint checks imports against the current account at preview and again on save.

- Export a comma-delimited CSV with Date, Time, SYS(mmHg), DIA(mmHg), optional Pulse(Beats/Min) and optional Note. Use YYYY-MM-DD or a quoted short English month date and a local clock time to the minute in 12- or 24-hour format. Preview accepts up to 5,000 rows and 1.5 MB.
- The monitor's date stays on the same calendar day. The local time is stored separately. Cuff pulse is independent of resting heart rate.
- The date, time, two pressures and pulse identify a reading. Different measurements in the same minute are preserved. A matching row, including one with only a changed note, is skipped. Edit notes in the log. Corrections retain the original CSV identity for future imports.
- The graph connects measured days and shows their means. Period averages weight each measured day equally. Select a point or use the arrow keys to review individual readings. The vault export includes individual measurements.

## Private genetics

Apply `supabase/migrations/20261218_private_genetics.sql` and regenerate Prisma. Keep the existing
`TOKEN_ENCRYPTION_KEY` stable. The app derives per-account encryption keys and authenticates each record
and optional PDF against its ID. Keep the key private and backed up. There is no automatic key rotation.

Use Records → Genetics. Open a Markdown review locally or type findings from a report. Choose findings,
inspect the final selection and confirm. The optional full PDF (up to 3 MB) can contain more than the selected
rows. Only approved rows and an explicitly attached file are sent to the app. Source dates distinguish a
print date from a report date. Review status and the latest clinician note can be updated separately.
Delete a report to remove its findings, review notes and PDF from active storage.

Example review file using synthetic data, with no extra text or pipes in values:

```md
# Health OS genetics review
Source: Example summary
Printed: 2026-01-01

## Wellness
| Page | Finding | Reported result |
| --- | --- | --- |
| 1 | Example marker | Example wording |
```

Use Printed or Reported for the date. Section titles are Health predispositions, Carrier status, Wellness,
Ancestry and Traits. There is no automatic PDF extraction or raw DNA processing. General document uploads
do not have the Genetics protections. Keep reports in Genetics. Ask requires per-question selection and
approval. The vault separately opts into all findings with review notes and, optionally, full PDFs.
Generated ZIP files are unencrypted. Use synthetic records only in tests, support messages and screenshots.

## Meal photos

Food → Meal photo accepts a camera shot or an existing photo. Health OS re-encodes it locally and shows
the image and optional ingredient details before sharing. The meal request uses the existing OpenAI
configuration and daily quota. No other health records are included. Estimates can miss ingredients,
oils and serving sizes. Remove unwanted items and adjust the percentage eaten, then review and edit
the meal type, portion, calories and macros. Only Save entry writes to the food log. The meal photo
is not stored in Health OS. A manual entry is always available.

## Daily nutrition goals

Apply `supabase/migrations/20261219_daily_nutrition_goals.sql` once before deployment and regenerate Prisma.
The new account-scoped table starts empty. Dashboard, Food and My progress use the same daily totals.
Choose **Set goals** on today's card. Enter whole calories and/or grams of protein, carbohydrates
and fat. A blank removes that target. Changes start on the account's current calendar date, replace
any settings made that same day and carry forward until changed. Previous days keep their own targets.

The bar shows how much of the target has been logged from food. Exercise calories do not increase
the target. A missing value on any meal marks just that nutrient incomplete until the entry is corrected.
No nutrition targets are inferred, sent to the assistant or included in vault exports.

## Smart scale

Apply `supabase/migrations/20261220_scale_history.sql` once before deploying and regenerate Prisma.
Open **Scale** from the menu or Import data. Choose the original English CSV with a quoted US
date and 12-hour time, pounds, percentages and the 14 measurement columns in the exported order.
Preview counts before import. Only measurements are saved. The file and its name remain on your device.
Use **Add reading** for an individual weigh-in. Re-export and import again for updates.

Identical normalized rows are skipped per account, including overlaps across exports. Different results at the
same local minute are retained. For the latest daily point, ties prefer the most complete record then
a stable fingerprint. Scale pulse stays separate from resting and cuff pulse. The dashboard uses
scale weight, with a manual vital taking priority on the same date. Only the Scale view loads the full
composition series. Long ranges show monthly means of each day's latest available value.
