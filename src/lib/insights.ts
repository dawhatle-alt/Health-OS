import { differenceInCalendarDays } from 'date-fns';
import { dailyMetrics, labMarkerTrend, vitals } from './demo-data';
import type { DailyMetric, Insight } from './types';

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

const percentChange = (current: number, previous: number) => ((current - previous) / previous) * 100;

const rollingAverage = (records: DailyMetric[], key: keyof DailyMetric, days: number) => {
  const values = records
    .slice(-days)
    .map((record) => record[key])
    .filter((value): value is number => typeof value === 'number');

  return values.length ? average(values) : 0;
};

export const deterministicInsights = (): Insight[] => {
  const insights: Insight[] = [];
  const last14 = rollingAverage(dailyMetrics, 'hrvMs', 14);
  const previous14 = average(dailyMetrics.slice(-28, -14).map((metric) => metric.hrvMs));
  const hrvChange = percentChange(last14, previous14);

  insights.push({
    id: 'insight-hrv-14',
    title: 'HRV is below the prior 14-day baseline',
    summary: `Average HRV is ${Math.abs(hrvChange).toFixed(1)}% ${hrvChange < 0 ? 'lower' : 'higher'} over the last 14 days compared with the prior 14-day window.`,
    severity: hrvChange < -8 ? 'watch' : 'info',
    ruleId: 'hrv_14_day_delta',
    sources: [{ label: 'Oura daily metrics', href: '/oura' }]
  });

  const currentWeight = vitals[vitals.length - 1].weightLb ?? 0;
  const thirtyDayWeight = [...vitals]
    .reverse()
    .find((record) => differenceInCalendarDays(new Date(vitals[vitals.length - 1].measuredAt), new Date(record.measuredAt)) >= 30)
    ?.weightLb;

  if (thirtyDayWeight) {
    const weightDelta = currentWeight - thirtyDayWeight;
    insights.push({
      id: 'insight-weight-30',
      title: 'Weight trend is moving down',
      summary: `Weight is ${Math.abs(weightDelta).toFixed(1)} lb ${weightDelta < 0 ? 'lower' : 'higher'} than the nearest reading at least 30 days ago.`,
      severity: weightDelta < 0 ? 'positive' : 'info',
      ruleId: 'weight_30_day_delta',
      sources: [{ label: 'Vitals history', href: '/vitals' }]
    });
  }

  const apob = labMarkerTrend('ApoB');
  const firstApoB = apob[0];
  const latestApoB = apob[apob.length - 1];
  if (firstApoB && latestApoB) {
    insights.push({
      id: 'insight-apob',
      title: 'ApoB improved across lab panels',
      summary: `ApoB moved from ${firstApoB.value} ${firstApoB.unit} on ${firstApoB.date} to ${latestApoB.value} ${latestApoB.unit} on ${latestApoB.date}.`,
      severity: latestApoB.value < firstApoB.value ? 'positive' : 'watch',
      ruleId: 'apob_panel_delta',
      sources: [{ label: 'Lab trend', href: '/labs' }]
    });
  }

  const thirtyDaySleepAverage = rollingAverage(dailyMetrics, 'sleepHours', 30);
  const lastWeekBelowAverage = dailyMetrics
    .slice(-7)
    .filter((metric) => metric.sleepHours < thirtyDaySleepAverage).length;

  insights.push({
    id: 'insight-sleep-week',
    title: 'Sleep dipped below baseline this week',
    summary: `Sleep duration was below the 30-day average (${thirtyDaySleepAverage.toFixed(2)} hours) on ${lastWeekBelowAverage} of the last 7 days.`,
    severity: lastWeekBelowAverage >= 3 ? 'watch' : 'info',
    ruleId: 'sleep_week_below_30_day_avg',
    sources: [{ label: 'Sleep trend', href: '/dashboard' }]
  });

  return insights;
};
