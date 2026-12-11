'use client';

import { ModulePage } from '@/components/ModulePage';
import { OuraConnectionCard } from '@/components/OuraConnectionCard';
import { dailyMetrics } from '@/lib/demo-data';

const rows = dailyMetrics.slice(-14).reverse().map((metric) => ({
  id: metric.id,
  date: metric.date,
  sleepScore: metric.sleepScore,
  readinessScore: metric.readinessScore,
  hrvMs: `${metric.hrvMs} ms`,
  restingHeartRateBpm: `${metric.restingHeartRateBpm} bpm`,
  temperatureDeviation: `${metric.temperatureDeviation}°`
}));

export default function OuraPage() {
  return (
    <ModulePage
      title="Oura"
      subtitle="Connect your Oura account to sync every day automatically, or import CSV/JSON files by hand."
      banner={<OuraConnectionCard />}
      primaryAction="Add Oura record"
      secondaryAction="Import CSV"
      metrics={[
        { label: 'Daily summaries', value: '90', detail: 'Normalized records with raw payloads retained.', trend: 1 },
        { label: 'Avg sleep', value: '7.2 h', detail: 'Last 30 days.', trend: -1, tone: 'warning' },
        { label: 'Avg readiness', value: '78', detail: 'Last 30 days.', trend: -2, tone: 'secondary' },
        { label: 'Avg HRV', value: '43 ms', detail: 'Last 30 days.', trend: -3, tone: 'warning' }
      ]}
      chart={{
        title: 'Sleep score and readiness',
        subtitle: 'Last 45 days',
        data: dailyMetrics.slice(-45).map((metric) => ({
          date: metric.date.slice(5),
          sleepScore: metric.sleepScore,
          readinessScore: metric.readinessScore
        })),
        dataKey: 'sleepScore',
        secondaryKey: 'readinessScore',
        type: 'area'
      }}
      rows={rows}
      columns={[
        { key: 'date', label: 'Date' },
        { key: 'sleepScore', label: 'Sleep' },
        { key: 'readinessScore', label: 'Readiness' },
        { key: 'hrvMs', label: 'HRV' },
        { key: 'restingHeartRateBpm', label: 'RHR' },
        { key: 'temperatureDeviation', label: 'Temp dev.' }
      ]}
      tableTitle="Recent Oura daily summaries"
      sidePanelTitle="Integration structure"
      sidePanelItems={[
        'Oura tokens are encrypted and stay on the server.',
        'A daily job syncs the last week of data at about 8 AM Central.',
        'Raw Oura payloads are kept next to the normalized daily metrics.'
      ]}
    />
  );
}
