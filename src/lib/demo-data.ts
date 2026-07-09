import { subDays, subMonths, formatISO } from 'date-fns';
import type {
  DailyMetric,
  DataImport,
  HealthDocument,
  HealthEvent,
  LabPanel,
  ProtocolItem,
  VitalMeasurement,
  Workout
} from './types';

const today = new Date('2026-07-09T12:00:00-05:00');

const isoDate = (date: Date) => formatISO(date, { representation: 'date' });

export const dailyMetrics: DailyMetric[] = Array.from({ length: 90 }, (_, index) => {
  const daysAgo = 89 - index;
  const date = subDays(today, daysAgo);
  const cycle = Math.sin(index / 7);
  const weekly = Math.cos(index / 5);
  const recentDrag = index > 76 ? (index - 76) * 0.8 : 0;

  return {
    id: `metric-${index + 1}`,
    date: isoDate(date),
    sleepScore: Math.round(82 + cycle * 7 - recentDrag),
    readinessScore: Math.round(80 + weekly * 8 - recentDrag * 0.7),
    activityScore: Math.round(78 + Math.sin(index / 4) * 10),
    hrvMs: Math.round(45 + cycle * 7 - recentDrag * 0.9),
    restingHeartRateBpm: Number((57 - cycle * 2 + recentDrag * 0.2).toFixed(1)),
    respiratoryRate: Number((14.1 + weekly * 0.3).toFixed(1)),
    temperatureDeviation: Number((Math.sin(index / 9) * 0.2).toFixed(2)),
    stressScore: Math.round(32 + weekly * 12 + recentDrag),
    steps: Math.round(7600 + Math.sin(index / 3) * 2100),
    caloriesActive: Math.round(520 + Math.cos(index / 4) * 120),
    sleepHours: Number((7.35 + cycle * 0.55 - recentDrag * 0.04).toFixed(2)),
    weightLb: Number((198 - index * 0.045 + Math.sin(index / 6) * 0.9).toFixed(1)),
    systolicBp: index % 9 === 0 ? Math.round(126 + Math.sin(index / 10) * 6) : undefined,
    diastolicBp: index % 9 === 0 ? Math.round(80 + Math.cos(index / 8) * 4) : undefined
  };
});

export const vitals: VitalMeasurement[] = Array.from({ length: 52 }, (_, index) => {
  const date = subDays(today, (51 - index) * 7);
  return {
    id: `vital-${index + 1}`,
    measuredAt: isoDate(date),
    weightLb: Number((205 - index * 0.18 + Math.sin(index / 3) * 1.4).toFixed(1)),
    bodyFatPct: Number((25.5 - index * 0.035 + Math.cos(index / 4) * 0.3).toFixed(1)),
    waistIn: Number((39.5 - index * 0.025).toFixed(1)),
    restingHeartRateBpm: Number((59 - Math.sin(index / 8) * 2).toFixed(1)),
    dailyNotes: index % 5 === 0 ? 'Travel, restaurant meals, and lighter training week.' : undefined
  };
});

export const bloodPressureReadings: VitalMeasurement[] = [
  { id: 'bp-1', measuredAt: '2026-05-17', systolicBp: 132, diastolicBp: 84, dailyNotes: 'Morning reading' },
  { id: 'bp-2', measuredAt: '2026-05-28', systolicBp: 128, diastolicBp: 81, dailyNotes: 'After walk' },
  { id: 'bp-3', measuredAt: '2026-06-12', systolicBp: 126, diastolicBp: 80, dailyNotes: 'Evening reading' },
  { id: 'bp-4', measuredAt: '2026-06-27', systolicBp: 124, diastolicBp: 78, dailyNotes: 'Rest day' },
  { id: 'bp-5', measuredAt: '2026-07-06', systolicBp: 129, diastolicBp: 82, dailyNotes: 'Poor sleep night before' }
];

export const labPanels: LabPanel[] = [
  {
    id: 'panel-2025-07',
    panelName: 'Annual Wellness Labs',
    labDate: '2025-07-08',
    provider: 'Quest Diagnostics',
    notes: 'Baseline panel before nutrition changes.',
    results: [
      { testName: 'ApoB', value: 111, unit: 'mg/dL', referenceRange: '< 90', status: 'high' },
      { testName: 'LDL-C', value: 154, unit: 'mg/dL', referenceRange: '< 100', status: 'high' },
      { testName: 'HDL-C', value: 47, unit: 'mg/dL', referenceRange: '> 40', status: 'optimal' },
      { testName: 'Triglycerides', value: 164, unit: 'mg/dL', referenceRange: '< 150', status: 'watch' },
      { testName: 'Glucose', value: 96, unit: 'mg/dL', referenceRange: '70-99', status: 'optimal' },
      { testName: 'A1c', value: 5.5, unit: '%', referenceRange: '< 5.7', status: 'optimal' },
      { testName: 'CRP', value: 2.4, unit: 'mg/L', referenceRange: '< 3.0', status: 'watch' },
      { testName: 'Vitamin D', value: 29, unit: 'ng/mL', referenceRange: '30-100', status: 'low' },
      { testName: 'ALT', value: 32, unit: 'U/L', referenceRange: '7-56', status: 'optimal' },
      { testName: 'Creatinine', value: 1.02, unit: 'mg/dL', referenceRange: '0.74-1.35', status: 'optimal' }
    ]
  },
  {
    id: 'panel-2026-01',
    panelName: 'Cardiometabolic Follow-up',
    labDate: '2026-01-13',
    provider: 'Labcorp',
    notes: 'After 6 months of training consistency and fiber increase.',
    results: [
      { testName: 'ApoB', value: 96, unit: 'mg/dL', referenceRange: '< 90', status: 'watch' },
      { testName: 'LDL-C', value: 132, unit: 'mg/dL', referenceRange: '< 100', status: 'high' },
      { testName: 'HDL-C', value: 51, unit: 'mg/dL', referenceRange: '> 40', status: 'optimal' },
      { testName: 'Triglycerides', value: 126, unit: 'mg/dL', referenceRange: '< 150', status: 'optimal' },
      { testName: 'Glucose', value: 92, unit: 'mg/dL', referenceRange: '70-99', status: 'optimal' },
      { testName: 'A1c', value: 5.4, unit: '%', referenceRange: '< 5.7', status: 'optimal' },
      { testName: 'CRP', value: 1.7, unit: 'mg/L', referenceRange: '< 3.0', status: 'optimal' },
      { testName: 'Vitamin D', value: 36, unit: 'ng/mL', referenceRange: '30-100', status: 'optimal' },
      { testName: 'ALT', value: 28, unit: 'U/L', referenceRange: '7-56', status: 'optimal' },
      { testName: 'Creatinine', value: 1.0, unit: 'mg/dL', referenceRange: '0.74-1.35', status: 'optimal' }
    ]
  },
  {
    id: 'panel-2026-06',
    panelName: 'Advanced Lipids + Hormones',
    labDate: '2026-06-19',
    provider: 'Function Health',
    notes: 'Added testosterone and kidney/liver markers.',
    results: [
      { testName: 'ApoB', value: 88, unit: 'mg/dL', referenceRange: '< 90', status: 'optimal' },
      { testName: 'LDL-C', value: 118, unit: 'mg/dL', referenceRange: '< 100', status: 'watch' },
      { testName: 'HDL-C', value: 54, unit: 'mg/dL', referenceRange: '> 40', status: 'optimal' },
      { testName: 'Triglycerides', value: 101, unit: 'mg/dL', referenceRange: '< 150', status: 'optimal' },
      { testName: 'Glucose', value: 89, unit: 'mg/dL', referenceRange: '70-99', status: 'optimal' },
      { testName: 'A1c', value: 5.3, unit: '%', referenceRange: '< 5.7', status: 'optimal' },
      { testName: 'CRP', value: 1.1, unit: 'mg/L', referenceRange: '< 3.0', status: 'optimal' },
      { testName: 'Vitamin D', value: 44, unit: 'ng/mL', referenceRange: '30-100', status: 'optimal' },
      { testName: 'Testosterone', value: 542, unit: 'ng/dL', referenceRange: '300-1000', status: 'optimal' },
      { testName: 'ALT', value: 25, unit: 'U/L', referenceRange: '7-56', status: 'optimal' },
      { testName: 'Creatinine', value: 0.97, unit: 'mg/dL', referenceRange: '0.74-1.35', status: 'optimal' }
    ]
  }
];

export const medications: ProtocolItem[] = [
  {
    id: 'med-1',
    name: 'Cetirizine',
    dosage: '10 mg',
    frequency: 'As needed',
    startDate: '2026-03-15',
    purpose: 'Seasonal allergies',
    notes: 'Used during high pollen weeks.'
  },
  {
    id: 'med-2',
    name: 'Magnesium glycinate',
    dosage: '200 mg',
    frequency: 'Nightly',
    startDate: '2026-05-02',
    purpose: 'Sleep quality support',
    notes: 'Track against sleep latency and HRV.'
  }
];

export const supplements: ProtocolItem[] = [
  {
    id: 'supp-1',
    name: 'Vitamin D3',
    dosage: '2000 IU',
    frequency: 'Daily',
    startDate: '2025-08-01',
    purpose: 'Correct low vitamin D',
    notes: 'Vitamin D rose from 29 to 44 ng/mL.'
  },
  {
    id: 'supp-2',
    name: 'Psyllium husk',
    dosage: '5 g',
    frequency: 'Daily',
    startDate: '2025-09-10',
    purpose: 'LDL/ApoB support',
    notes: 'Take away from other medications.'
  },
  {
    id: 'supp-3',
    name: 'Creatine monohydrate',
    dosage: '5 g',
    frequency: 'Daily',
    startDate: '2026-02-04',
    purpose: 'Strength training support',
    notes: 'Monitor kidney markers for context.'
  }
];

export const workouts: Workout[] = Array.from({ length: 24 }, (_, index) => {
  const types = ['Zone 2 Run', 'Strength', 'Intervals', 'Mobility'] as const;
  const type = types[index % types.length];
  return {
    id: `workout-${index + 1}`,
    workoutAt: isoDate(subDays(today, index * 3)),
    type,
    durationMin: type === 'Mobility' ? 25 : type === 'Strength' ? 55 : 42,
    intensity: type === 'Intervals' ? 'High' : type === 'Mobility' ? 'Low' : 'Moderate',
    calories: type === 'Strength' ? 380 : type === 'Intervals' ? 520 : 410,
    recoveryScore: Math.round(76 + Math.sin(index / 2) * 10),
    notes: type === 'Intervals' ? 'Hard session; watch next-day HRV.' : 'Completed as planned.'
  };
});

export const documents: HealthDocument[] = [
  {
    id: 'doc-1',
    title: 'Advanced Lipids + Hormones PDF',
    category: 'Bloodwork',
    fileName: 'function-health-2026-06.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1842000,
    uploadedAt: '2026-06-20',
    notes: 'Linked to June lab panel.'
  },
  {
    id: 'doc-2',
    title: 'Oura Daily Export CSV',
    category: 'Oura export',
    fileName: 'oura-daily-2026-q2.csv',
    mimeType: 'text/csv',
    sizeBytes: 243000,
    uploadedAt: '2026-07-01',
    notes: 'Manual import for sleep/readiness/activity.'
  },
  {
    id: 'doc-3',
    title: 'Primary Care Visit Notes',
    category: 'Doctor visit',
    fileName: 'pcp-notes-2026-06-24.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 925000,
    uploadedAt: '2026-06-24',
    notes: 'Discussed lipids, BP, and recovery trend.'
  }
];

export const events: HealthEvent[] = [
  {
    id: 'event-1',
    eventAt: '2026-07-06',
    type: 'Vital',
    title: 'Blood pressure reading',
    description: '129/82 after a poor sleep night.'
  },
  {
    id: 'event-2',
    eventAt: '2026-06-24',
    type: 'Doctor visit',
    title: 'Primary care follow-up',
    description: 'Reviewed cardiometabolic trend and home blood pressure.'
  },
  {
    id: 'event-3',
    eventAt: '2026-06-20',
    type: 'Document',
    title: 'Lab PDF uploaded',
    description: 'Advanced lipids and hormones panel linked to source document.'
  },
  {
    id: 'event-4',
    eventAt: '2026-06-19',
    type: 'Lab panel',
    title: 'Advanced Lipids + Hormones resulted',
    description: 'ApoB improved to 88 mg/dL.'
  },
  {
    id: 'event-5',
    eventAt: '2026-05-02',
    type: 'Supplement start',
    title: 'Started magnesium glycinate',
    description: 'Track against sleep quality and HRV.'
  }
];

export const imports: DataImport[] = [
  {
    id: 'import-1',
    importType: 'Oura CSV',
    fileName: 'oura-daily-2026-q2.csv',
    status: 'Completed',
    rowsProcessed: 90,
    completedAt: '2026-07-01'
  },
  {
    id: 'import-2',
    importType: 'Lab PDF',
    fileName: 'function-health-2026-06.pdf',
    status: 'Needs review',
    rowsProcessed: 11,
    completedAt: '2026-06-20'
  },
  {
    id: 'import-3',
    importType: 'Vitals CSV',
    fileName: 'weight-bp-history.csv',
    status: 'Completed',
    rowsProcessed: 57,
    completedAt: '2026-06-30'
  }
];

export const labMarkerTrend = (marker: string) =>
  labPanels
    .map((panel) => {
      const result = panel.results.find((item) => item.testName === marker);
      return result ? { date: panel.labDate, value: result.value, unit: result.unit } : null;
    })
    .filter(Boolean) as { date: string; value: number; unit: string }[];

export const latestMetric = dailyMetrics[dailyMetrics.length - 1];
export const previousMetric = dailyMetrics[dailyMetrics.length - 8];
