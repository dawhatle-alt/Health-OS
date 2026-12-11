import { ouraDailyImportSchema } from './validation';

export type NormalizedOuraDaily = {
  date: string;
  sleepScore?: number;
  readinessScore?: number;
  activityScore?: number;
  hrvMs?: number;
  restingHeartRateBpm?: number;
  respiratoryRate?: number;
  temperatureDeviation?: number;
  stressScore?: number;
  /** The fields below come from the Oura API sync; they are mirrored into HealthMetricDaily only. */
  steps?: number;
  caloriesActive?: number;
  sleepHours?: number;
  workoutCount?: number;
  rawPayload: unknown;
};

export function normalizeOuraDailyPayload(payload: unknown): NormalizedOuraDaily {
  const record = payload as Record<string, unknown>;
  const parsed = ouraDailyImportSchema.parse({
    date: record.date ?? record.day,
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
