import type { VitalMeasurement } from './types';

export type PressureInput = {
  date: string; time: string; sys: number; dia: number; pulse: number | null; notes: string;
};

export type PressureVital = VitalMeasurement & { systolicBp: number; diastolicBp: number };
export const hasPressure = (v: VitalMeasurement): v is PressureVital =>
  v.systolicBp != null && v.diastolicBp != null;

// General vitals can share a date and note with a BP pair, even after a clock time is added.
export function sharesVitalDate(v: {
  weightLb?: number | null; bodyFatPct?: number | null; waistIn?: number | null;
  sleepHours?: number | null; restingHeartRateBpm?: number | null;
}) {
  return [v.weightLb, v.bodyFatPct, v.waistIn, v.sleepHours, v.restingHeartRateBpm].some(n => n != null);
}

export const pressureKey = (r: PressureInput) => [r.date, r.time, r.sys, r.dia, r.pulse ?? ''].join('|');
export function newReadings(rows: PressureInput[], existing: Set<string>) {
  const seen = new Set(existing);
  return rows.filter(row => {
    const key = pressureKey(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function pressureError(row: PressureInput, today: string) {
  const date = new Date(row.date + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== row.date || row.date < '1900-01-01' || row.date > today)
    return 'Check the date. Use a real calendar day through today.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return 'Check the local time.';
  const valid = (n: number) => Number.isInteger(n) && n > 0 && n <= 999;
  if (!valid(row.sys) || !valid(row.dia) || row.sys <= row.dia)
    return 'Check both pressures. Use whole numbers with systolic above diastolic.';
  if (row.pulse != null && !valid(row.pulse)) return 'Check pulse or leave it blank.';
  if (row.notes.length > 2000 || row.notes.includes('\0')) return 'Check the note (up to 2,000 characters).';
  return '';
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function day(value: string) {
  const parts = /^([a-z]{3})\s+(\d{1,2}),\s*(\d{4})$/i.exec(value);
  if (!parts) return value;
  const month = months.indexOf(parts[1].toLowerCase()) + 1;
  return parts[3] + '-' + String(month).padStart(2, '0') + '-' + parts[2].padStart(2, '0');
}
function clock(value: string) {
  const parts = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(value);
  if (!parts) return '';
  const hour = Number(parts[1]);
  if (parts[3] && (hour < 1 || hour > 12)) return '';
  const h = parts[3] ? (hour % 12) + (parts[3].toLowerCase() === 'pm' ? 12 : 0) : hour;
  return String(h).padStart(2, '0') + ':' + parts[2];
}
export function pressureCSV(table: string[][], today: string): PressureInput[] {
  const headers = (table[0] ?? []).map(h => h.replace(/^\uFEFF/, '').replace(/\s/g, '').toLowerCase());
  function column(...names: string[]) { return headers.findIndex(h => names.includes(h)); }
  const date = column('date'), time = column('time'), sys = column('sys(mmhg)', 'sys', 'systolic'),
    dia = column('dia(mmhg)', 'dia', 'diastolic'), pulse = column('pulse(beats/min)', 'pulse', 'pulse(bpm)'),
    note = column('note', 'notes');
  if (Math.min(date, time, sys, dia) < 0 || new Set(headers).size !== headers.length)
    throw Error('Expected Date, Time, SYS(mmHg), DIA(mmHg) and optional Pulse(Beats/Min) and Note columns.');
  if (table.length < 2 || table.length > 5001) throw Error('Choose a file with 1 to 5,000 readings.');
  return table.slice(1).map((cells, i) => {
    const prefix = 'Row ' + (i + 2) + ' · ';
    if (cells.length !== headers.length) throw Error(prefix + 'Check the number of columns.');
    const value = (index: number) => cells[index]?.trim() ?? '';
    const integer = (index: number) => /^\d+$/.test(value(index)) ? Number(value(index)) : NaN;
    const row = { date: day(value(date)), time: clock(value(time)), sys: integer(sys),
      dia: integer(dia), pulse: value(pulse) ? integer(pulse) : null, notes: value(note) };
    const error = pressureError(row, today);
    if (error) throw Error(prefix + error);
    return row;
  });
}

export function dailyPressure(vitals: VitalMeasurement[]) {
  const byDay = new Map<string, { sys: number; dia: number; count: number }>();
  for (const v of vitals) {
    if (!hasPressure(v)) continue;
    const totals = byDay.get(v.measuredAt) ?? { sys: 0, dia: 0, count: 0 };
    totals.sys += v.systolicBp;
    totals.dia += v.diastolicBp;
    totals.count++;
    byDay.set(v.measuredAt, totals);
  }
  return [...byDay].map(([date, v]) => ({
    date, systolicBp: v.sys / v.count, diastolicBp: v.dia / v.count, count: v.count
  })).sort((a, b) => a.date.localeCompare(b.date));
}

export function clockLabel(time?: string) {
  if (!time) return '';
  const h = Number(time.slice(0, 2));
  return (h % 12 || 12) + time.slice(2) + (h < 12 ? ' AM' : ' PM');
}
