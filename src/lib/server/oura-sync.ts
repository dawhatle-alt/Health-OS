import { SourceType, type OuraConnection } from '@prisma/client';
import { decryptSecret, encryptSecret } from '@/lib/security';
import { mergeOuraCollections } from '@/lib/oura-api-mapping';
import { prisma } from './db';
import { saveOuraDailySummaries } from './oura-store';
import { hasCompletedOuraHistory, ouraGrants } from './oura-scopes';
import {
  OuraApiError,
  OuraAuthError,
  fetchOuraCollection,
  refreshOuraTokens,
  type OuraTokens
} from './oura-api';

/** Days fetched per backfill step. Oura's daily activity documents are large, so keep it modest. */
const BACKFILL_CHUNK_DAYS = 90;
/** The daily sync always re-reads at least this many recent days: Oura revises scores after the fact. */
const RECENT_SYNC_MIN_DAYS = 7;
const RECENT_SYNC_MAX_DAYS = 90;
/** Oura launched its first ring in 2015; nothing older exists. */
const OURA_EPOCH = '2015-01-01';
/** Refresh the access token when it has less than this long left. */
const REFRESH_MARGIN_MS = 10 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

export const toDay = (date: Date) => date.toISOString().slice(0, 10);
export const dayToDate = (day: string) => new Date(`${day}T12:00:00.000Z`);
export const addDays = (day: string, days: number) => toDay(new Date(dayToDate(day).getTime() + days * DAY_MS));
/** Today in UTC, plus one day so the user's "today" is covered in any US time zone. */
const latestDay = () => addDays(toDay(new Date()), 1);

export function encryptTokens(tokens: OuraTokens) {
  return {
    accessTokenEncrypted: encryptSecret(tokens.accessToken),
    refreshTokenEncrypted: encryptSecret(tokens.refreshToken),
    accessTokenExpiresAt: tokens.expiresAt
  };
}

/**
 * Refreshes the access token while holding a row lock, so the cron job and a manual sync can't
 * both spend the same single-use refresh token. A caller that waited on the lock sees the fresh
 * token the other one stored and uses it.
 */
async function refreshAccessToken(connectionId: string, rejectedToken?: string): Promise<string> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "OuraConnection" WHERE id = ${connectionId} FOR UPDATE`;
        const current = await tx.ouraConnection.findUniqueOrThrow({ where: { id: connectionId } });
        const currentToken = decryptSecret(current.accessTokenEncrypted);
        const stillFresh = current.accessTokenExpiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS;
        // Another request refreshed while we waited (or the stored token is not the one Oura
        // rejected): use the stored token instead of spending the refresh token again.
        if (rejectedToken ? currentToken !== rejectedToken : stillFresh) {
          return currentToken;
        }
        const tokens = await refreshOuraTokens(decryptSecret(current.refreshTokenEncrypted));
        await tx.ouraConnection.update({
          where: { id: connectionId },
          data: { ...encryptTokens(tokens), status: 'active' }
        });
        return tokens.accessToken;
      },
      { timeout: 20_000, maxWait: 20_000 }
    );
  } catch (error) {
    if (error instanceof OuraAuthError) {
      await prisma.ouraConnection.update({
        where: { id: connectionId },
        data: { status: 'needs_reconnect', lastSyncError: 'Oura sign-in expired. Reconnect Oura to resume syncing.' }
      });
    }
    throw error;
  }
}

async function accessTokenFor(connection: OuraConnection) {
  if (connection.accessTokenExpiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
    return decryptSecret(connection.accessTokenEncrypted);
  }
  return refreshAccessToken(connection.id);
}

/** Runs `work` with a valid access token, refreshing once if Oura rejects it. */
async function withAccessToken<T>(connection: OuraConnection, work: (token: string) => Promise<T>): Promise<T> {
  const token = await accessTokenFor(connection);
  try {
    return await work(token);
  } catch (error) {
    if (!(error instanceof OuraAuthError)) throw error;
    const refreshed = await refreshAccessToken(connection.id, token);
    return work(refreshed);
  }
}

/** The OAuth scope each endpoint needs. Oura's consent screen lets people untick scopes. */
const ENDPOINT_SCOPE: Record<string, 'daily' | 'workout'> = {
  daily_sleep: 'daily',
  daily_readiness: 'daily',
  daily_activity: 'daily',
  daily_stress: 'daily',
  sleep: 'daily',
  workout: 'workout'
};

/** Endpoints whose 403 is treated as "no data" rather than failing the sync. */
const OPTIONAL_ENDPOINTS = new Set(['workout', 'daily_stress']);

/**
 * Fetches one endpoint. It is skipped (no data) when the granted scopes are known and don't
 * include its scope. A 403 on an optional endpoint (workouts, stress) is treated as no data; a
 * 403 on a core sleep/readiness/activity endpoint fails the sync, because it usually means the
 * Oura membership lapsed and we must not mark the backfill finished with nothing imported.
 */
async function fetchIfGranted(connection: OuraConnection, path: string, token: string, start: string, end: string) {
  if (!ouraGrants(connection.scopes)[ENDPOINT_SCOPE[path]]) return [];
  try {
    return await fetchOuraCollection(path, token, start, end);
  } catch (error) {
    if (error instanceof OuraApiError && error.status === 403) {
      if (OPTIONAL_ENDPOINTS.has(path)) return [];
      throw new OuraApiError(
        'Oura refused access to your data (HTTP 403). Check that your Oura membership is active, then press Sync now.',
        403
      );
    }
    throw error;
  }
}

/**
 * Fetches every supported Oura endpoint for [startDay, endDay] (inclusive) and saves one row per
 * day. We ask Oura for a day of padding on both sides (its date filters differ by endpoint: sleep
 * periods are filtered by bedtime, and end dates can be exclusive) and then keep only days in range.
 */
async function syncDays(connection: OuraConnection, startDay: string, endDay: string) {
  const queryStart = addDays(startDay, -1);
  const queryEnd = addDays(endDay, 1);
  const collections = await withAccessToken(connection, async (token) => {
    const [dailySleep, dailyReadiness, dailyActivity, dailyStress, sleep, workout] = await Promise.all([
      fetchIfGranted(connection, 'daily_sleep', token, queryStart, queryEnd),
      fetchIfGranted(connection, 'daily_readiness', token, queryStart, queryEnd),
      fetchIfGranted(connection, 'daily_activity', token, queryStart, queryEnd),
      fetchIfGranted(connection, 'daily_stress', token, queryStart, queryEnd),
      fetchIfGranted(connection, 'sleep', token, queryStart, queryEnd),
      fetchIfGranted(connection, 'workout', token, queryStart, queryEnd)
    ]);
    return { dailySleep, dailyReadiness, dailyActivity, dailyStress, sleep, workout };
  });

  const rows = mergeOuraCollections(collections, startDay, endDay);
  if (rows.length === 0) return 0;
  const result = await saveOuraDailySummaries(connection.userId, rows, {
    sourceType: SourceType.OURA_API,
    importType: 'oura_api_sync',
    fileName: `Oura API ${startDay} to ${endDay}`
  });
  return result.rowsProcessed;
}

const daysOf = (documents: Record<string, unknown>[]) =>
  documents
    .map((document) => (typeof document.day === 'string' ? document.day.slice(0, 10) : null))
    .filter((day): day is string => Boolean(day))
    .sort();

/** How far back to probe daily_activity before the earliest other record, per probe. */
const ACTIVITY_PROBE_DAYS = 60;

/**
 * Earliest day the Oura account has any data, or null when it has none. The light endpoints
 * (sleep, readiness, stress, workouts) are scanned in full. Daily activity documents are large,
 * so instead of scanning all of them we probe the 60 days before that date, stepping back again
 * while activity keeps turning up.
 */
async function findEarliestDay(connection: OuraConnection): Promise<string | null> {
  const end = latestDay();
  return withAccessToken(connection, async (token) => {
    const light = await Promise.all(
      ['daily_sleep', 'daily_readiness', 'daily_stress', 'workout'].map((path) =>
        fetchIfGranted(connection, path, token, OURA_EPOCH, end)
      )
    );
    let earliest: string | null = daysOf(light.flat())[0] ?? null;

    // No light data at all: look for activity-only history in yearly windows, newest first.
    if (!earliest) {
      for (let windowEnd = end; windowEnd > OURA_EPOCH; windowEnd = addDays(windowEnd, -365)) {
        const activity = await fetchIfGranted(connection, 'daily_activity', token, addDays(windowEnd, -365), windowEnd);
        const days = daysOf(activity);
        if (days.length === 0) break;
        earliest = days[0];
      }
      return earliest;
    }

    for (let probes = 0; probes < 60 && earliest > OURA_EPOCH; probes += 1) {
      const activity = await fetchIfGranted(
        connection,
        'daily_activity',
        token,
        addDays(earliest, -ACTIVITY_PROBE_DAYS),
        earliest
      );
      const first = daysOf(activity)[0];
      if (!first || first >= earliest) break;
      earliest = first;
    }
    return earliest;
  });
}

export type SyncOutcome = {
  daysSaved: number;
  backfillComplete: boolean;
  backfilledThrough: string | null;
  earliestDay: string | null;
};

async function recordError(connectionId: string, error: unknown) {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw === 'fetch failed' ? 'Could not reach Oura. Will retry on the next sync.' : raw;
  await prisma.ouraConnection
    .update({ where: { id: connectionId }, data: { lastSyncError: message.slice(0, 500) } })
    .catch(() => undefined);
}

/**
 * Advances the full-history backfill, newest days first, until it finishes or `budgetMs` runs
 * out. Progress is saved after every chunk, so the next call resumes where this one stopped.
 */
export async function runBackfillStep(connectionId: string, budgetMs: number): Promise<SyncOutcome> {
  const startedAt = Date.now();
  let connection = await prisma.ouraConnection.findUniqueOrThrow({ where: { id: connectionId } });
  let daysSaved = 0;

  try {
    if (!connection.backfillEarliestDate && !hasCompletedOuraHistory(connection)) {
      const earliest = await findEarliestDay(connection);
      // Canonicalize only after discovery succeeds. A truly empty account then stays
      // complete. Do not reset a newer connection or another worker's saved progress.
      const initialized = await prisma.ouraConnection.updateMany({
        where: {
          id: connectionId, status: 'active', connectedAt: connection.connectedAt,
          backfillEarliestDate: null, backfillCursor: null, backfillCompletedAt: connection.backfillCompletedAt
        },
        data: {
          scopes: ouraGrants(connection.scopes).canonical,
          lastSyncError: null,
          ...(earliest
            ? { backfillEarliestDate: dayToDate(earliest), backfillCursor: dayToDate(addDays(latestDay(), 1)),
                backfillCompletedAt: null }
            : { backfillCompletedAt: new Date(), lastSyncAt: new Date() })
        }
      });
      connection = await prisma.ouraConnection.findUniqueOrThrow({ where: { id: connectionId } });
      if (!initialized.count) return backfillOutcome(connection, 0);
    }

    let chunks = 0;
    while (!connection.backfillCompletedAt && connection.backfillEarliestDate && connection.backfillCursor) {
      // Always make progress: at least one chunk per call, then more while the budget lasts.
      if (chunks > 0 && Date.now() - startedAt > budgetMs) break;
      chunks += 1;
      const earliest = toDay(connection.backfillEarliestDate);
      const cursor = toDay(connection.backfillCursor); // first day already done
      const chunkEnd = addDays(cursor, -1);
      const candidateStart = addDays(cursor, -BACKFILL_CHUNK_DAYS);
      const chunkStart = candidateStart < earliest ? earliest : candidateStart;

      daysSaved += await syncDays(connection, chunkStart, chunkEnd);
      const done = chunkStart <= earliest;
      connection = await prisma.ouraConnection.update({
        where: { id: connectionId },
        data: {
          backfillCursor: dayToDate(chunkStart),
          backfillCompletedAt: done ? new Date() : null,
          lastSyncAt: new Date(),
          lastSyncError: null
        }
      });
    }
  } catch (error) {
    await recordError(connectionId, error);
    throw error;
  }

  return backfillOutcome(connection, daysSaved);
}

function backfillOutcome(connection: OuraConnection, daysSaved: number): SyncOutcome {
  return {
    daysSaved,
    backfillComplete: hasCompletedOuraHistory(connection),
    backfilledThrough: connection.backfillCursor ? toDay(connection.backfillCursor) : null,
    earliestDay: connection.backfillEarliestDate ? toDay(connection.backfillEarliestDate) : null
  };
}

/**
 * Re-reads recent days: at least the last week, and back to a few days before the previous sync
 * if that was longer ago (for example when a daily run was missed).
 */
export async function runRecentSync(connectionId: string): Promise<number> {
  const connection = await prisma.ouraConnection.findUniqueOrThrow({ where: { id: connectionId } });
  const end = latestDay();
  const daysSinceLast = connection.lastSyncAt
    ? Math.ceil((Date.now() - connection.lastSyncAt.getTime()) / DAY_MS) + 3
    : RECENT_SYNC_MIN_DAYS;
  const span = Math.min(RECENT_SYNC_MAX_DAYS, Math.max(RECENT_SYNC_MIN_DAYS, daysSinceLast));
  try {
    const daysSaved = await syncDays(connection, addDays(end, -span), end);
    await prisma.ouraConnection.update({
      where: { id: connectionId },
      data: { lastSyncAt: new Date(), lastSyncError: null }
    });
    return daysSaved;
  } catch (error) {
    await recordError(connectionId, error);
    throw error;
  }
}

/**
 * One sync pass for a connection: continue the backfill if it isn't finished, otherwise refresh
 * recent days. Used by both the "Sync now" button and the daily cron job.
 */
export async function syncConnection(connectionId: string, budgetMs: number): Promise<SyncOutcome> {
  const connection = await prisma.ouraConnection.findUniqueOrThrow({ where: { id: connectionId } });
  if (connection.status !== 'active') {
    throw new OuraAuthError('Oura needs to be reconnected.');
  }
  const grants = ouraGrants(connection.scopes);
  if (!grants.daily && !grants.workout) {
    const message = 'Reconnect Oura and allow daily summaries or workouts to import readings.';
    await prisma.ouraConnection.updateMany({
      where: { id: connectionId, connectedAt: connection.connectedAt },
      data: { status: 'needs_reconnect', lastSyncError: message }
    });
    throw new OuraAuthError(message);
  }
  if (!hasCompletedOuraHistory(connection)) {
    return runBackfillStep(connectionId, budgetMs);
  }
  const daysSaved = await runRecentSync(connectionId);
  return backfillOutcome(connection, daysSaved);
}
