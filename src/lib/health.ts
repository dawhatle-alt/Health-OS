import { clockLabel, dailyPressure } from './blood-pressure';
import type { HealthDocument, HealthEvent, LabPanel, ProtocolItem, VitalMeasurement, Workout } from './types';

export const measures = {
  readinessScore: ['Readiness', 'pt', 'tone'],
  sleepScore: ['Sleep score', 'pt', 'violet'],
  hrvMs: ['HRV', 'ms', 'tone'],
  restingHeartRateBpm: ['Resting HR', 'bpm', 'rose'],
  weightLb: ['Weight', 'lb', 'sea'],
  activityScore: ['Activity', 'pt', 'sea'],
  steps: ['Steps', 'steps', 'tone'],
  sleepHours: ['Sleep time', 'h', 'violet'],
  systolicBp: ['Systolic BP', 'mmHg', 'rose'],
  diastolicBp: ['Diastolic BP', 'mmHg', 'sea'],
  temperatureDeviation: ['Temperature change', '°', 'hot'],
  respiratoryRate: ['Respiratory rate', 'breaths/min', 'tone'],
  stressScore: ['Stress score', 'pt', 'violet']
} as const;

export type Measure = keyof typeof measures;
export const trendKeys = Object.keys(measures) as Measure[];
// Steps already have their own vault entry. Keep the existing assistant and insight inputs unchanged.
export const measureKeys = trendKeys.filter(k => k !== 'steps');
export type Reading = { date: string; caloriesActive?: number | null } & Partial<Record<Measure, number | null>>;
export type Panel = Omit<LabPanel, 'results'> & {
  documentId?: string;
  results: { testName: string; value: number; unit: string; referenceRange: string; status: string }[];
};
export type Meal = {
  id: string; date: string; meal: string; summary: string; portion: string; notes: string;
  calories?: number | null; proteinG?: number | null; carbsG?: number | null; fatG?: number | null;
};
export type NutritionTargets = Record<'calories' | 'proteinG' | 'carbsG' | 'fatG', number | null>;
export type NutritionGoal = NutritionTargets & { effectiveFrom: string };
export type Snapshot = {
  nutritionGoals?: NutritionGoal[];
  timezone?: string;
  meals?: Meal[];
  ai?: 'server' | 'personal' | 'off';
  source: 'demo' | 'database';
  account: string;
  today: string;
  greeting: string;
  metrics: Reading[];
  vitals: VitalMeasurement[];
  panels: Panel[];
  workouts: (Omit<Workout, 'calories' | 'recoveryScore' | 'intensity'> & {
    calories?: number | null; recoveryScore?: number | null; intensity: string; photoId?: string;
  })[];
  medications: ProtocolItem[];
  supplements: ProtocolItem[];
  documents: HealthDocument[];
  events: HealthEvent[];
  imports: { id: string; fileName: string; status: string; importType: string; rowsProcessed: number; completedAt: string }[];
};

export const accountDay = (timezone: string, now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(now);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
// A dashboard date can be valid even if there are no records for the day.
export function requestedDay(value: string | null, today: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > today) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && iso(date) === value ? value : undefined;
}

export const offset = (date: string, days: number) => iso(new Date(Date.parse(date) + days * 86400000));
export const formatDate = (date: string, full = false) => new Date(date).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: full ? 'numeric' : undefined, timeZone: 'UTC'
});
export const number = (n: number) => Number(n.toFixed(1)).toString();
export function change(n: number, key: Measure) {
  const unit = measures[key][1];
  const value = Number(n.toFixed(1));
  return (value > 0 ? '+' : '') + value + ' ' + unit + (unit === 'pt' && Math.abs(value) !== 1 ? 's' : '');
}

// Only compare exact calendar days. Missing measurements are never zeroes.
export function latest(rows: Reading[], key: Measure) {
  const row = rows.findLast(item => item[key] != null);
  if (!row) return null;
  const value = row[key]!;
  const previous = rows.find(item => item.date === offset(row.date, -7))?.[key];
  return { value, date: row.date, delta: previous == null ? null : value - previous };
}

export function calendar(rows: Reading[], end: string, days: number): Reading[] {
  const byDay = new Map(rows.map(r => [r.date, r]));
  return Array.from({ length: days }, (_, i) => {
    const date = offset(end, i + 1 - days);
    return byDay.get(date) ?? { date };
  });
}

export function windowStats(rows: Reading[], key: Measure, start: string, end: string) {
  const values = rows.filter(r => r.date >= start && r.date <= end)
    .map(r => r[key]).filter((v): v is number => v != null);
  return { count: values.length, mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
}

export function around(rows: Reading[], key: Measure, day: string) {
  return {
    before: windowStats(rows, key, offset(day, -30), offset(day, -1)),
    after: windowStats(rows, key, offset(day, 1), offset(day, 30))
  };
}

export function mergeVitals(metrics: Reading[], vitals: VitalMeasurement[]) {
  const days = new Map(metrics.map(row => [row.date, { ...row }]));
  for (const vital of vitals) {
    const date = vital.measuredAt;
    const row: Reading = days.get(date) ?? { date };
    for (const key of ['weightLb', 'restingHeartRateBpm', 'sleepHours'] as const) {
      if (vital[key] != null) row[key] = vital[key];
    }
    days.set(date, row);
  }
  // Give each measured day one point, regardless of how often the cuff was used.
  for (const { date, systolicBp, diastolicBp } of dailyPressure(vitals)) {
    days.set(date, { ...days.get(date), date, systolicBp, diastolicBp });
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function markers(panels: Panel[]) {
  const entries = panels.flatMap(panel => panel.results.map(r => ({
    ...r, date: panel.labDate, provider: panel.provider, panel: panel.panelName,
    documentId: panel.documentId, id: JSON.stringify([r.testName, r.unit])
  }))).sort((a, b) => a.date.localeCompare(b.date));
  const groups = new Map<string, typeof entries>();
  for (const entry of entries) {
    const series = groups.get(entry.id) ?? [];
    series.push(entry);
    groups.set(entry.id, series);
  }
  return groups;
}

export function timeline(data: Snapshot): HealthEvent[] {
  const result = [...data.events];
  const add = (id: string, eventAt: string, type: string, title: string, description: string) => {
    result.push({ id: type + '-' + id, eventAt, type, title, description });
  };
  for (const m of data.meals ?? []) add(m.id, m.date, 'Food', m.meal + ' · ' + m.summary,
    [m.portion, m.calories != null && m.calories + ' kcal', m.proteinG != null && m.proteinG + ' g protein'].filter(Boolean).join(' · '));
  for (const w of data.workouts) add(w.id, w.workoutAt, 'Workout', w.type, w.durationMin + ' min · ' + w.intensity);
  for (const p of data.panels) add(p.id, p.labDate, 'Lab panel', p.panelName, p.results.length + ' markers · ' + p.provider);
  for (const v of data.vitals) {
    const detail = [
      clockLabel(v.bpTime), v.cuffPulseBpm != null && 'Cuff pulse ' + v.cuffPulseBpm + ' bpm',
      v.weightLb != null && v.weightLb + ' lb',
      v.systolicBp != null && v.diastolicBp != null && v.systolicBp + '/' + v.diastolicBp + ' mmHg',
      v.sleepHours != null && v.sleepHours + ' h sleep', v.dailyNotes
    ].filter(Boolean).join(' · ');
    add(v.id, v.measuredAt, 'Vital', v.systolicBp ? 'Blood pressure' : 'Vitals', detail);
  }
  for (const d of data.documents) add(d.id, d.uploadedAt, 'Document', d.title, d.category);
  for (const kind of ['medications', 'supplements'] as const) {
    for (const r of data[kind]) {
      const type = kind === 'medications' ? 'Medication' : 'Supplement';
      add(r.id, r.startDate, type, 'Started ' + r.name, r.dosage + ' · ' + r.frequency);
      if (r.endDate) add(r.id + '-end', r.endDate, type, 'Stopped ' + r.name, r.notes);
    }
  }
  return result.sort((a, b) => b.eventAt.localeCompare(a.eventAt));
}
