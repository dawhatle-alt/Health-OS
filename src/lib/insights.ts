import { change, formatDate, latest, measures, measureKeys, type Reading } from './health';
import type { Insight } from './types';

// The caller supplies the current account's data, including when seeding the demo account.
export function deterministicInsights(rows: Reading[]): Insight[] {
  return measureKeys.flatMap(key => {
    const point = latest(rows, key);
    if (!point || point.delta == null) return [];
    const [label, unit] = measures[key];
    return [{
      id: 'week-' + key,
      title: label + ' · ' + change(point.delta, key),
      summary: formatDate(point.date, true) + ' · ' + point.value + ' ' + unit + ' compared with ' +
        Number((point.value - point.delta).toFixed(2)) + ' ' + unit + ' seven days earlier.',
      severity: 'info' as const,
      ruleId: 'week_' + key,
      sources: [{ label: 'See trend', href: '/trends?metric=' + key + '&day=' + point.date }]
    }];
  });
}
