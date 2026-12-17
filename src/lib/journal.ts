import { measures, measureKeys, offset, windowStats, type Meal, type Snapshot } from './health';

export const nutrients = { calories: 'Calories', proteinG: 'Protein', carbsG: 'Carbs', fatG: 'Fat' };
export const nutrientKeys = Object.keys(nutrients) as (keyof typeof nutrients)[];

export function totals(rows: Meal[]) {
  return nutrientKeys.map(key => {
    const known = rows.flatMap(row => row[key] == null ? [] : [row[key]]);
    return { key, label: nutrients[key], unit: key === 'calories' ? 'kcal' : 'g',
      total: known.length ? Number(known.reduce((sum, value) => sum + value, 0).toFixed(2)) : null,
      missing: rows.length - known.length };
  });
}

export const sources = { metrics: 'Oura & vitals', panels: 'Lab results', meals: 'Nutrition',
  workouts: 'Workouts', medications: 'Medications', supplements: 'Supplements' };
export type Source = keyof typeof sources;
export const sourceKeys = Object.keys(sources) as Source[];

// Build the exact text shown for review. No account IDs, free-text notes, documents or images.
export function contextFor(data: Snapshot, enabled: Source[], days: number) {
  const end = data.today, start = offset(end, 1 - days);
  const inRange = (day: string) => day >= start && day <= end;
  const sections: string[] = [];
  for (const key of enabled) {
    let rows: string[];
    if (key === 'metrics') {
      rows = measureKeys.flatMap(metric => {
        const recent = data.metrics.filter(r => inRange(r.date) && r[metric] != null);
        const last = recent.at(-1);
        if (!last) return [];
        const now = windowStats(recent, metric, start, end);
        const before = windowStats(data.metrics, metric, offset(start, -days), offset(start, -1));
        const label = metric === 'systolicBp' || metric === 'diastolicBp' ? measures[metric][0] + ' daily average' : measures[metric][0];
        return [label + ' (' + measures[metric][1] + ') · ' + last.date + ' ' + Number(last[metric]!.toFixed(2)) +
          ' · mean ' + now.mean?.toFixed(2) + ' over ' + now.count + ' days' +
          (before.mean != null ? ' · prior ' + days + ' days mean ' + before.mean.toFixed(2) + ' over ' + before.count + ' days' : '')];
      });
    } else if (key === 'panels') {
      rows = data.panels.filter(p => p.labDate <= end).slice(-3).flatMap(p =>
        [p.labDate + ' · ' + p.panelName, ...p.results.map(r =>
          [r.testName, r.value, r.unit, r.referenceRange && 'reference ' + r.referenceRange, r.status]
            .filter(x => x !== '').join(' '))]);
    } else if (key === 'meals') {
      const entries = (data.meals ?? []).filter(m => inRange(m.date));
      rows = [...new Set(entries.map(m => m.date))].sort().map(day => {
        const meals = entries.filter(m => m.date === day);
        return day + ' · ' + meals.map(m => m.summary + ' ' + m.portion).join(', ') + ' · ' +
          totals(meals).map(t => t.label + ' ' + (t.total ?? 'unknown') + ' ' + t.unit +
            (t.missing ? ' (' + t.missing + ' missing)' : '')).join(', ');
      });
    } else if (key === 'workouts') {
      rows = data.workouts.filter(w => inRange(w.workoutAt)).map(w =>
        [w.workoutAt, w.type, w.durationMin + ' min', w.intensity, w.calories == null ? '' : w.calories + ' kcal'].join(' '));
    } else {
      rows = data[key].filter(item => item.startDate <= end && (!item.endDate || item.endDate >= start))
        .map(item => [item.name, item.dosage, item.frequency, item.startDate, item.endDate ?? 'ongoing'].join(' · '));
    }
    sections.push(sources[key] + (key === 'panels' ? ' (latest three panels, any date)' : '') +
      '\n' + (rows.join('\n') || 'No records in this selection.'));
  }
  return sections.length ? 'Period ' + start + ' to ' + end + '. Missing records are unknown.\n\n' + sections.join('\n\n') : '';
}
