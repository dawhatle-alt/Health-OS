import { Prisma, SourceType } from '@prisma/client';
import type { NormalizedOuraDaily } from '@/lib/oura';
import { prisma } from './db';

/** Store each calendar day at 12:00 UTC so a date never drifts across a day boundary. */
export const toStoredDate = (value: string) => {
  const day = value.slice(0, 10);
  const date = new Date(`${day}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new Error(`Invalid Oura date: ${value}`);
  }
  return date;
};

export const isValidOuraDate = (value: string) => {
  try {
    toStoredDate(value);
    return true;
  } catch {
    return false;
  }
};

export type OuraSaveResult = {
  importId: string;
  rowsProcessed: number;
  created: number;
  updated: number;
};

/**
 * Upserts normalized Oura rows into OuraDailySummary (raw payload kept) and mirrors the
 * Oura fields into HealthMetricDaily. Re-importing a day overwrites the Oura fields present
 * in the new row and the raw payload; fields it omits, and non-Oura fields on
 * HealthMetricDaily (weight, blood pressure, notes), are left as they were.
 */
export async function saveOuraDailySummaries(
  userId: string,
  rows: NormalizedOuraDaily[],
  options: { fileName?: string; sourceType?: SourceType; importType?: string } = {}
): Promise<OuraSaveResult> {
  const sourceType = options.sourceType ?? SourceType.IMPORT;
  // If the same day appears twice in one payload, the last row wins.
  const byDate = new Map<string, NormalizedOuraDaily & { storedDate: Date }>();
  for (const row of rows) {
    const storedDate = toStoredDate(row.date);
    byDate.set(storedDate.toISOString(), { ...row, storedDate });
  }
  const uniqueRows = [...byDate.values()];

  return prisma.$transaction(async (tx) => {
    const existing = await tx.ouraDailySummary.findMany({
      where: { userId, date: { in: uniqueRows.map((row) => row.storedDate) } },
      select: { date: true }
    });
    const existingDates = new Set(existing.map((row) => row.date.toISOString()));

    for (const row of uniqueRows) {
      // Fields missing from this row stay undefined, so a partial re-import keeps earlier values.
      const ouraFields = {
        sleepScore: row.sleepScore,
        readinessScore: row.readinessScore,
        activityScore: row.activityScore,
        hrvMs: row.hrvMs,
        restingHeartRateBpm: row.restingHeartRateBpm,
        respiratoryRate: row.respiratoryRate,
        temperatureDeviation: row.temperatureDeviation,
        stressScore: row.stressScore
      };
      // Both sources can supply sleep hours. File imports omit steps and active calories.
      const metricOnlyFields = {
        steps: row.steps,
        caloriesActive: row.caloriesActive,
        sleepHours: row.sleepHours
      };
      const rawPayload = (row.rawPayload ?? {}) as Prisma.InputJsonValue;

      await tx.ouraDailySummary.upsert({
        where: { userId_date: { userId, date: row.storedDate } },
        create: {
          userId,
          date: row.storedDate,
          ...ouraFields,
          workoutCount: row.workoutCount ?? 0,
          rawPayload,
          source: 'oura',
          sourceType
        },
        update: { ...ouraFields, workoutCount: row.workoutCount, rawPayload, sourceType }
      });

      await tx.healthMetricDaily.upsert({
        where: { userId_date: { userId, date: row.storedDate } },
        create: { userId, date: row.storedDate, ...ouraFields, ...metricOnlyFields, source: 'oura', sourceType },
        update: { ...ouraFields, ...metricOnlyFields }
      });
    }

    const dataImport = await tx.dataImport.create({
      data: {
        userId,
        importType: options.importType ?? 'oura_daily',
        fileName: options.fileName,
        status: 'Completed',
        rowsProcessed: uniqueRows.length,
        completedAt: new Date()
      },
      select: { id: true }
    });

    const updated = uniqueRows.filter((row) => existingDates.has(row.storedDate.toISOString())).length;
    return {
      importId: dataImport.id,
      rowsProcessed: uniqueRows.length,
      created: uniqueRows.length - updated,
      updated
    };
  }, { timeout: 60_000 });
}
