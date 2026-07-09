'use client';

import { ModulePage } from '@/components/ModulePage';
import { bloodPressureReadings, vitals } from '@/lib/demo-data';

const rows = [...vitals.slice(-10), ...bloodPressureReadings].reverse().map((vital) => ({
  id: vital.id,
  measuredAt: vital.measuredAt,
  weightLb: vital.weightLb ? `${vital.weightLb} lb` : '',
  bodyFatPct: vital.bodyFatPct ? `${vital.bodyFatPct}%` : '',
  bloodPressure: vital.systolicBp ? `${vital.systolicBp}/${vital.diastolicBp}` : '',
  restingHeartRateBpm: vital.restingHeartRateBpm ? `${vital.restingHeartRateBpm} bpm` : '',
  waistIn: vital.waistIn ? `${vital.waistIn} in` : '',
  dailyNotes: vital.dailyNotes ?? ''
}));

export default function VitalsPage() {
  return (
    <ModulePage
      title="Vitals"
      subtitle="Manual and imported measurements for weight, body fat, blood pressure, heart rate, waist, sleep, and notes."
      primaryAction="Add vital"
      secondaryAction="Import CSV"
      metrics={[
        { label: 'Weight', value: '195.9 lb', detail: 'Down across the last 12 months.', trend: -1, tone: 'success' },
        { label: 'Body fat', value: '23.9%', detail: 'Estimated weekly trend.', trend: -1, tone: 'success' },
        { label: 'Blood pressure', value: '129/82', detail: 'Most recent home reading.', trend: 1, tone: 'warning' },
        { label: 'Waist', value: '38.2 in', detail: 'Measured weekly.', trend: -1, tone: 'secondary' }
      ]}
      chart={{
        title: 'Weight trend',
        subtitle: 'Weekly readings',
        data: vitals.slice(-24).map((vital) => ({ date: vital.measuredAt.slice(5), weight: vital.weightLb ?? 0 })),
        dataKey: 'weight',
        type: 'area'
      }}
      rows={rows}
      columns={[
        { key: 'measuredAt', label: 'Date' },
        { key: 'weightLb', label: 'Weight' },
        { key: 'bodyFatPct', label: 'Body fat' },
        { key: 'bloodPressure', label: 'BP' },
        { key: 'restingHeartRateBpm', label: 'RHR' },
        { key: 'waistIn', label: 'Waist' },
        { key: 'dailyNotes', label: 'Notes' }
      ]}
      tableTitle="Recent vital measurements"
    />
  );
}
