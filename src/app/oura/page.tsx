'use client';

import { ModulePage } from '@/components/ModulePage';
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
      subtitle="Manual CSV/JSON ingestion today, with an API-ready structure for Personal Access Token or OAuth syncing later."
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
        'Store encrypted Oura token server-side only.',
        'Persist raw API payloads before normalization.',
        'Use source references to connect Oura records to insights.'
      ]}
    />
  );
}
