import { dailyMetrics as demoDailyMetrics } from '@/lib/demo-data';
import { getCurrentUserId } from './current-user';
import { isDatabaseConfigured, prisma } from './db';

export type DashboardMetric = {
  date: string;
  sleepScore: number | null;
  readinessScore: number | null;
  activityScore: number | null;
  hrvMs: number | null;
  restingHeartRateBpm: number | null;
  weightLb: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
};

export type DashboardData = {
  source: 'database' | 'demo';
  metrics: DashboardMetric[];
};

const DAYS_TO_LOAD = 90;

const demoData = (): DashboardData => ({
  source: 'demo',
  metrics: demoDailyMetrics.map((metric) => ({
    date: metric.date,
    sleepScore: metric.sleepScore,
    readinessScore: metric.readinessScore,
    activityScore: metric.activityScore,
    hrvMs: metric.hrvMs,
    restingHeartRateBpm: metric.restingHeartRateBpm,
    weightLb: metric.weightLb ?? null,
    systolicBp: metric.systolicBp ?? null,
    diastolicBp: metric.diastolicBp ?? null
  }))
});

/**
 * Daily metrics for the dashboard, oldest first. Reads the signed-in user's HealthMetricDaily
 * rows and falls back to the bundled demo data when there is no database or no rows yet.
 */
export async function getDashboardData(): Promise<DashboardData> {
  if (!isDatabaseConfigured()) return demoData();

  try {
    const userId = await getCurrentUserId();
    // The proxy already requires sign-in for the dashboard; this only guards direct calls.
    if (!userId) return demoData();
    const rows = await prisma.healthMetricDaily.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: DAYS_TO_LOAD
    });
    if (rows.length === 0) return demoData();

    return {
      source: 'database',
      metrics: rows.reverse().map((row) => ({
        date: row.date.toISOString().slice(0, 10),
        sleepScore: row.sleepScore,
        readinessScore: row.readinessScore,
        activityScore: row.activityScore,
        hrvMs: row.hrvMs,
        restingHeartRateBpm: row.restingHeartRateBpm,
        weightLb: row.weightLb,
        systolicBp: row.systolicBp,
        diastolicBp: row.diastolicBp
      }))
    };
  } catch (error) {
    console.error('Dashboard could not read from the database; showing demo data instead.', error);
    return demoData();
  }
}
