import { ouraDailyImportSchema } from './validation';

export type NormalizedOuraDaily = {
  date: string;
  sleepHours?: number;
  sleepScore?: number;
  readinessScore?: number;
  activityScore?: number;
  hrvMs?: number;
  restingHeartRateBpm?: number;
  respiratoryRate?: number;
  temperatureDeviation?: number;
  stressScore?: number;
  rawPayload: unknown;
};

export function normalizeOuraDailyPayload(payload: unknown): NormalizedOuraDaily {
  const record = Object.fromEntries(Object.entries(payload as Record<string, unknown>)
    .filter(([, value]) => value != null && !(typeof value === 'string' && !value.trim())));
  const parsed = ouraDailyImportSchema.parse({
    date: record.date ?? record.day,
    sleepHours: record.sleepHours ?? record.sleep_hours,
    sleepScore: record.sleepScore ?? record.sleep_score,
    readinessScore: record.readinessScore ?? record.readiness_score,
    activityScore: record.activityScore ?? record.activity_score,
    hrvMs: record.hrvMs ?? record.hrv_ms,
    restingHeartRateBpm: record.restingHeartRateBpm ?? record.resting_heart_rate,
    respiratoryRate: record.respiratoryRate ?? record.respiratory_rate,
    temperatureDeviation: record.temperatureDeviation ?? record.temperature_deviation,
    stressScore: record.stressScore ?? record.stress_score
  });

  return {
    ...parsed,
    rawPayload: payload
  };
}

export async function fetchOuraDailySummaries(_encryptedToken: string) {
  throw new Error('Oura API sync is intentionally scaffolded. Decrypt the token server-side and call Oura from this service.');
}
