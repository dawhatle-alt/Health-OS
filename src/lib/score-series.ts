import { calendar, formatDate, type Reading } from './health';

export const scoreKeys = ['sleepScore', 'readinessScore'] as const;
export type ScoreKey = typeof scoreKeys[number];
export type Span = 7 | 30 | 90 | 365;

function mean(rows: Reading[], key: ScoreKey) {
  const values = rows.map(r => r[key]).filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
  return { value: values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null, count: values.length };
}

function group(rows: Reading[]) {
  return {
    start: rows[0].date, end: rows[rows.length - 1].date, rows,
    sleepScore: mean(rows, 'sleepScore'), readinessScore: mean(rows, 'readinessScore')
  };
}
export type ScoreGroup = ReturnType<typeof group>;

// Keep the complete rolling window, including partial months on both ends.
// Calendar slots without data never count as zero, or bridge gaps.
export function scoreSeries(rows: Reading[], end: string, span: Span) {
  const days = calendar(rows, end, span);
  const groups = new Map<string, Reading[]>();
  days.forEach((day, i) => {
    const id = span === 365 ? day.date.slice(0, 7)
      : span === 90 ? String(Math.floor((span - 1 - i) / 7)) : day.date;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(day);
  });
  return [...groups.values()].map(group);
}

export function dailyScores(g: ScoreGroup) {
  return g.rows.map(row => group([row]));
}

export function period(g: ScoreGroup) {
  if (g.start === g.end) return formatDate(g.start, true);
  const a = formatDate(g.start, g.start.slice(0,4) !== g.end.slice(0,4));
  if (g.start.slice(0,7) === g.end.slice(0,7)) return a + '–' + Number(g.end.slice(-2)) + ', ' + g.end.slice(0,4);
  return a + ' – ' + formatDate(g.end, true);
}

// Use a single scale for both panels, with three labelled grid lines.
export function scoreScale(points: ScoreGroup[]) {
  const values = points.flatMap(p => scoreKeys.map(key => p[key].value)).filter((v): v is number => v != null);
  if (!values.length) return [0, 50, 100];
  const low = Math.min(...values), high = Math.max(...values);
  for (const step of [5, 10, 15, 20, 25, 30, 40, 50]) {
    const center = Math.min(100 - step, Math.max(step, Math.round((low + high) / 10) * 5));
    if (center - step <= low && center + step >= high) return [center - step, center, center + step];
  }
  return [0, 50, 100];
}
