import { requestedDay, type Reading } from './health';

export const scaleFields = {
  weightLb: { label: 'Weight', unit: 'lb', max: 2000 },
  bmi: { label: 'BMI', unit: '', max: 300 },
  bodyFatPct: { label: 'Body fat', unit: '%', max: 100 },
  fatFreeLb: { label: 'Fat-free weight', unit: 'lb', max: 2000 },
  subcutaneousFatPct: { label: 'Subcutaneous fat', unit: '%', max: 100 },
  visceralFat: { label: 'Visceral fat', unit: 'level', max: 500 },
  waterPct: { label: 'Body water', unit: '%', max: 100 },
  skeletalMusclePct: { label: 'Skeletal muscle', unit: '%', max: 100 },
  muscleLb: { label: 'Muscle mass', unit: 'lb', max: 2000 },
  boneLb: { label: 'Bone mass', unit: 'lb', max: 2000 },
  proteinPct: { label: 'Body protein', unit: '%', max: 100 },
  bmrKcal: { label: 'BMR', unit: 'kcal', max: 50000 },
  metabolicAge: { label: 'Metabolic age', unit: 'yr', max: 200 },
  pulseBpm: { label: 'Scale pulse', unit: 'bpm', max: 400 }
} as const;
export type ScaleKey = keyof typeof scaleFields;
export const keys = Object.keys(scaleFields) as ScaleKey[];
export type WeighIn = { taken: string; weightLb: number } & Record<ScaleKey, number | null>;
export type ScaleRow = WeighIn & { fingerprint: string; source: string };

export const scaleHeader = 'Time,Weight,BMI,Body Fat,Fat-Free Body Weight,Subcutaneous Fat,Visceral Fat,Body Water,Skeletal Muscles,Muscle Mass,Bone Mass,Protein,BMR,Metabolic Age,Heart Rate';

export function validWeighIn(row: unknown, today: string): row is WeighIn {
  if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).length !== keys.length + 1) return false;
  const r = row as WeighIn;
  if (typeof r.taken !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.taken) ||
    !requestedDay(r.taken.slice(0, 10), today) || !(r.weightLb > 0)) return false;
  return keys.every(k => {
    const n = r[k];
    return n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0 &&
      n <= scaleFields[k].max && Number(n.toFixed(3)) === n);
  });
}

// The export has a quoted US wall time, including a comma and often a narrow space before AM/PM.
// Keep that minute exactly as recorded. A different measurement at the same time is a separate row.
export function identity(row: WeighIn) {
  return [row.taken, ...keys.map(k => row[k])].join('|');
}

export function parseScale(csv: string, today: string) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.shift()?.trim() !== scaleHeader)
    throw Error('Choose the original scale CSV with Time, Weight, BMI and the body composition columns.');
  const unique = new Map<string, WeighIn>();
  let count = 0;
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    const match = line.trim().match(/^"(\d{1,2})\/(\d{1,2})\/(\d{4}),\s*(\d{1,2}):(\d\d)\s*(AM|PM)",(.+)$/i);
    if (!match || +match[4] < 1 || +match[4] > 12) throw Error('Check the date and time on line ' + (i + 2) + '.');
    const [, month, date, year, hour, minute, ampm, values] = match;
    const h = +hour % 12 + (ampm.toUpperCase() === 'PM' ? 12 : 0);
    const taken = year + '-' + month.padStart(2, '0') + '-' + date.padStart(2, '0') + 'T' + String(h).padStart(2, '0') + ':' + minute;
    const cells = values.split(',').map(c => c.trim());
    if (cells.length !== keys.length) throw Error('Check the column count on line ' + (i + 2) + '.');
    const amounts = keys.map((k, index) => {
      const cell = cells[index], unit = scaleFields[k].unit;
      if (cell === '--' || cell === '') return [k, null];
      const parsed = cell.match(/^(\d+(?:\.\d{1,3})?)\s*([a-z%]*)$/i);
      if (!parsed || parsed[2].toLowerCase() !== (unit === 'level' || unit === 'yr' ? '' : unit))
        throw Error('Check ' + scaleFields[k].label + ' and its units on line ' + (i + 2) + '.');
      return [k, Number(parsed[1])];
    });
    const row = { taken, ...Object.fromEntries(amounts) };
    if (!validWeighIn(row, today)) throw Error('Check the date, weight and values on line ' + (i + 2) + '.');
    unique.set(identity(row), row);
    count++;
    if (count > 10000) throw Error('Choose a smaller date range of up to 10,000 readings.');
  }
  if (!count) throw Error('No readings in this file.');
  return { rows: [...unique.values()], duplicates: count - unique.size };
}

// Input is sorted from newest to oldest, with fuller records first when times tie.
export function withScaleWeights(rows: Reading[], scale: Pick<WeighIn, 'taken' | 'weightLb'>[]) {
  const dates = new Map(rows.map(r => [r.date, r]));
  const seen = new Set<string>();
  for (const { taken, weightLb } of scale) {
    const date = taken.slice(0, 10);
    if (seen.has(date)) continue;
    seen.add(date);
    dates.set(date, { ...dates.get(date), date, weightLb });
  }
  return [...dates.values()];
}

export function scaleSeries(rows: WeighIn[], key: ScaleKey, start: string, end: string, monthly: boolean) {
  const days = new Set<string>();
  const groups = new Map<string, { sum: number; n: number }>();
  for (const row of rows) {
    const date = row.taken.slice(0, 10), value = row[key];
    if (date < start || date > end || days.has(date) || value === null) continue;
    days.add(date);
    const period = monthly ? date.slice(0, 7) : date;
    const group = groups.get(period) ?? { sum: 0, n: 0 };
    group.sum += value;
    group.n++;
    groups.set(period, group);
  }
  return [...groups].reverse().map(([date, { sum, n }]) => ({ date, value: Number((sum / n).toFixed(3)), n }));
}
