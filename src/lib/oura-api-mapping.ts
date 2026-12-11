import type { NormalizedOuraDaily } from './oura';

/** Raw documents from the Oura API v2 for one sync window, keyed by endpoint. */
export type OuraCollections = {
  dailySleep: Record<string, unknown>[];
  dailyReadiness: Record<string, unknown>[];
  dailyActivity: Record<string, unknown>[];
  dailyStress: Record<string, unknown>[];
  sleep: Record<string, unknown>[];
  workout: Record<string, unknown>[];
};

// Large per-minute/per-5-minute series. We drop them from the stored raw payload to keep the
// database small (years of history would otherwise be tens of MB); every summary field is kept.
const HEAVY_FIELDS = new Set([
  'met',
  'class_5_min',
  'heart_rate',
  'hrv',
  'sleep_phase_5_min',
  'sleep_phase_30_sec',
  'movement_30_sec'
]);

export function stripHeavyFields(document: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(document).filter(([key]) => !HEAVY_FIELDS.has(key)));
}

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const positive = (value: unknown) => {
  const n = num(value);
  return n !== undefined && n > 0 ? n : undefined;
};
const score = (value: unknown) => {
  const n = num(value);
  return n !== undefined && n >= 0 && n <= 100 ? Math.round(n) : undefined;
};
const whole = (value: unknown) => {
  const n = num(value);
  return n !== undefined && n >= 0 ? Math.round(n) : undefined;
};
const dayOf = (document: Record<string, unknown>) =>
  typeof document.day === 'string' ? document.day.slice(0, 10) : undefined;

/**
 * Picks the night's main sleep period for a day: a `long_sleep` if there is one, otherwise the
 * longest period that is not a rest or deleted period.
 */
export function mainSleepPeriod(periods: Record<string, unknown>[]) {
  const usable = periods.filter((period) => period.type !== 'deleted' && period.type !== 'rest');
  const longSleeps = usable.filter((period) => period.type === 'long_sleep');
  const candidates = longSleeps.length > 0 ? longSleeps : usable;
  return candidates.reduce<Record<string, unknown> | undefined>((best, period) => {
    if (!best) return period;
    return (num(period.total_sleep_duration) ?? 0) > (num(best.total_sleep_duration) ?? 0) ? period : best;
  }, undefined);
}

/**
 * Merges the Oura API documents into one normalized row per day, keeping only days in
 * [startDay, endDay] (inclusive, YYYY-MM-DD). Fields Oura did not report stay undefined so an
 * upsert never wipes values saved earlier.
 *
 * Mapping: sleep score from daily_sleep; readiness score and temperature deviation from
 * daily_readiness; activity score, steps and active calories from daily_activity; HRV (average),
 * resting heart rate (lowest), breathing rate and sleep hours from the main sleep period.
 * Oura's stress data is time-based (seconds stressed), not a 0-100 score, so it stays in the raw
 * payload and stressScore is left unset.
 */
export function mergeOuraCollections(collections: OuraCollections, startDay: string, endDay: string): NormalizedOuraDaily[] {
  type DayBucket = {
    dailySleep?: Record<string, unknown>;
    dailyReadiness?: Record<string, unknown>;
    dailyActivity?: Record<string, unknown>;
    dailyStress?: Record<string, unknown>;
    sleep: Record<string, unknown>[];
    workout: Record<string, unknown>[];
  };
  const days = new Map<string, DayBucket>();
  const bucket = (day: string) => {
    let entry = days.get(day);
    if (!entry) {
      entry = { sleep: [], workout: [] };
      days.set(day, entry);
    }
    return entry;
  };
  const inRange = (day: string | undefined): day is string => Boolean(day && day >= startDay && day <= endDay);

  const single = [
    ['dailySleep', collections.dailySleep],
    ['dailyReadiness', collections.dailyReadiness],
    ['dailyActivity', collections.dailyActivity],
    ['dailyStress', collections.dailyStress]
  ] as const;
  for (const [key, documents] of single) {
    for (const document of documents) {
      const day = dayOf(document);
      if (inRange(day)) bucket(day)[key] = document;
    }
  }
  for (const document of collections.sleep) {
    const day = dayOf(document);
    if (inRange(day)) bucket(day).sleep.push(document);
  }
  for (const document of collections.workout) {
    const day = dayOf(document);
    if (inRange(day)) bucket(day).workout.push(document);
  }

  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, entry]) => {
      const main = mainSleepPeriod(entry.sleep);
      const totalSleepSeconds = positive(main?.total_sleep_duration);
      const row: NormalizedOuraDaily = {
        date: day,
        sleepScore: score(entry.dailySleep?.score),
        readinessScore: score(entry.dailyReadiness?.score),
        activityScore: score(entry.dailyActivity?.score),
        temperatureDeviation: num(entry.dailyReadiness?.temperature_deviation),
        hrvMs: positive(main?.average_hrv),
        restingHeartRateBpm: positive(main?.lowest_heart_rate),
        respiratoryRate: positive(main?.average_breath),
        sleepHours: totalSleepSeconds !== undefined ? Math.round((totalSleepSeconds / 3600) * 100) / 100 : undefined,
        steps: whole(entry.dailyActivity?.steps),
        caloriesActive: whole(entry.dailyActivity?.active_calories),
        workoutCount: entry.workout.length,
        rawPayload: {
          source: 'oura_api_v2',
          daily_sleep: entry.dailySleep ?? null,
          daily_readiness: entry.dailyReadiness ?? null,
          daily_activity: entry.dailyActivity ? stripHeavyFields(entry.dailyActivity) : null,
          daily_stress: entry.dailyStress ?? null,
          sleep: entry.sleep.map(stripHeavyFields),
          workouts: entry.workout
        }
      };
      return row;
    });
}
