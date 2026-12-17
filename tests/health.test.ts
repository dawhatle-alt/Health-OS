import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { proxy } from '../src/proxy';
import { GET as cronSync } from '../src/app/api/cron/oura-sync/route';
import { normalizeOuraDailyPayload } from '../src/lib/oura';
import { mergeOuraCollections } from '../src/lib/oura-api-mapping';
import { isValidOuraDate } from '../src/lib/server/oura-store';
import { hasCompletedOuraHistory, ouraGrants } from '../src/lib/server/oura-scopes';
import { around, calendar, latest, markers, mergeVitals, offset, type Panel } from '../src/lib/health';
import { deterministicInsights } from '../src/lib/insights';

test('an empty account has no example insights or readings', () => {
  assert.deepEqual(deterministicInsights([]), []);
  assert.equal(latest([], 'readinessScore'), null);
  assert.deepEqual(mergeVitals([], []), []);
});

test('a missing weekday is not replaced by the previous available reading', () => {
  const rows = [
    { date: '2026-02-28', readinessScore: 70 },
    { date: '2026-03-08', readinessScore: 78 },
    { date: '2026-03-09', readinessScore: null }
  ];
  assert.deepEqual(latest(rows, 'readinessScore'), { date: '2026-03-08', value: 78, delta: null });
  assert.deepEqual(deterministicInsights(rows), []);
});

test('zero scores are valid. Insights link to the precise dated observation', () => {
  const rows = [{ date: '2026-02-23', activityScore: 2 }, { date: '2026-03-02', activityScore: 0 }];
  const [result] = deterministicInsights(rows);
  assert.equal(result.title, 'Activity · -2 pts');
  assert.equal(result.sources[0].href, '/trends?metric=activityScore&day=2026-03-02');
});

test('calendar preserves missing days across a year boundary and leap day', () => {
  assert.equal(offset('2024-03-01', -1), '2024-02-29');
  const rows = calendar([{ date: '2025-12-31', sleepScore: 81 }], '2026-01-02', 3);
  assert.deepEqual(rows, [{ date: '2025-12-31', sleepScore: 81 }, { date: '2026-01-01' }, { date: '2026-01-02' }]);
});

test('before and after exclude the event, missing values and days outside the windows', () => {
  const day = '2026-06-07';
  const rows = [-31, -30, -1, 0, 1, 30, 31].map((n, i) => ({
    date: offset(day, n), hrvMs: [10, 12, 14, 50, null, 15, 59][i]
  }));
  assert.deepEqual(around(rows, 'hrvMs', day), {
    before: { count: 2, mean: 13 }, after: { count: 1, mean: 15 }
  });
  assert.deepEqual(around(rows, 'sleepScore', day).after, { count: 0, mean: null });
});

test('the latest manual entry wins for supplied fields without erasing other values', () => {
  const date = '2026-02-14';
  const daily = [{ date, sleepScore: 83, weightLb: null }];
  const result = mergeVitals(daily, [
    { id: 'a', measuredAt: date, weightLb: 165 },
    { id: 'b', measuredAt: date, weightLb: 164.6, sleepHours: 7 },
    { id: 'c', measuredAt: date, systolicBp: 120, diastolicBp: 80 }
  ]);
  assert.deepEqual(result, [{ date, sleepScore: 83, weightLb: 164.6, sleepHours: 7, systolicBp: 120, diastolicBp: 80 }]);
  assert.equal(daily[0].weightLb, null);
});

test('lab values are chronological and incompatible units stay separate', () => {
  const panel = (labDate: string, unit: string, value: number): Panel => ({
    id: labDate, panelName: 'Sample', labDate, provider: '', notes: '',
    results: [{ testName: 'Marker', value, unit, status: '', referenceRange: '' }]
  });
  const series = markers([panel('2026-04-02', 'mg/dL', 4), panel('2026-04-01', 'mg/dL', 3), panel('2026-04-03', 'mmol/L', 2)]);
  assert.deepEqual([...series.values()].map(group => group.map(r => r.value)), [[3, 4], [2]]);
});

test('signed-out visitors can read the two policy pages while account routes stay private', async () => {
  const visit = (path: string) => proxy(new NextRequest(new URL(path, 'https://example.org')));

  for (const path of ['/privacy', '/terms', '/privacy?from=signin']) {
    const response = await visit(path);
    assert.equal(response.headers.get('x-middleware-next'), '1', path);
  }

  for (const path of ['/dashboard', '/settings', '/privacy/account', '/terms-extra']) {
    const response = await visit(path);
    assert.equal(response.status, 307, path);
    const destination = new URL(response.headers.get('location')!);
    assert.equal(destination.pathname, '/signin');
    assert.equal(destination.searchParams.get('callbackUrl'), path);
  }

  assert.equal((await visit('/api/health-summary')).status, 401);
});

test('only the exact scheduled route bypasses Google sign-in and it still requires a secret', async () => {
  const path = '/api/cron/oura-sync';
  const request = new NextRequest(new URL(path, 'https://example.org'));
  assert.equal((await proxy(request)).headers.get('x-middleware-next'), '1');
  assert.equal((await cronSync(request)).status, 401);
  for (const other of [path + '/extra', '/api/cron/other', '/api/oura/status', '/api/oura/callback', '/api/oura/sync']) {
    assert.equal((await proxy(new NextRequest(new URL(other, 'https://example.org')))).status, 401, other);
  }
});

test('file imports and Oura sync share sleep hours and respect missing values', () => {
  const day = '2024-02-29';
  assert.equal(isValidOuraDate(day), true);
  assert.equal(isValidOuraDate('2025-02-29'), false);
  const file = normalizeOuraDailyPayload({ date: day, sleep_hours: '7.5', sleep_score: ' ', activity_score: '0' });
  assert.equal(file.sleepHours, 7.5);
  assert.equal(file.sleepScore, undefined);
  assert.equal(file.activityScore, 0);
  assert.equal(file.steps, undefined);
  const [api] = mergeOuraCollections({
    dailySleep: [], dailyReadiness: [], dailyStress: [], workout: [{ day }],
    sleep: [{ day, type: 'long_sleep', total_sleep_duration: 27000 }],
    dailyActivity: [{ day, steps: 5021, active_calories: 250 }]
  }, day, day);
  assert.equal(api.sleepHours, file.sleepHours);
  assert.equal(api.steps, 5021);
  assert.equal(api.caloriesActive, 250);
  assert.equal(api.workoutCount, 1);
  assert.equal(api.sleepScore, undefined);
});

test('Oura accepts both scope formats and respects partial or unrelated grants', () => {
  const both = ouraGrants('extapi:daily extapi:heartrate extapi:workout extapi:spo2');
  assert.equal(both.daily, true);
  assert.equal(both.workout, true);
  assert.equal(ouraGrants('extapi:daily, extapi:spo2').workout, false);
  assert.equal(ouraGrants('extapi:workout').daily, false);
  assert.equal(ouraGrants('daily workout').daily, true);
  assert.equal(ouraGrants('daily,extapi:workout').workout, true);
  assert.equal(ouraGrants('other:daily extapi:daily_extra').daily, false);
  assert.equal(ouraGrants('extapi:heartrate').workout, false);
  assert.equal(ouraGrants(null).daily, true);
  assert.equal(ouraGrants(null).workout, true);
});

test('only a skipped empty history is reopened and a verified empty result stays complete', () => {
  const time = new Date('2026-01-01T12:00:00Z');
  const empty = { scopes: 'extapi:daily extapi:workout', backfillCompletedAt: time,
    backfillEarliestDate: null, backfillCursor: null };
  assert.equal(hasCompletedOuraHistory(empty), false);
  assert.equal(hasCompletedOuraHistory({ ...empty, scopes: 'extapi:daily' }), false);
  assert.equal(hasCompletedOuraHistory({ ...empty, scopes: 'extapi:workout' }), false);
  assert.equal(hasCompletedOuraHistory({ ...empty, scopes: ouraGrants(empty.scopes).canonical }), true);
  assert.equal(hasCompletedOuraHistory({ ...empty, scopes: 'daily workout' }), true);
  assert.equal(hasCompletedOuraHistory({ ...empty, scopes: null }), true);
  assert.equal(hasCompletedOuraHistory({ ...empty, backfillEarliestDate: time, backfillCursor: time }), true);
  assert.equal(hasCompletedOuraHistory({ ...empty, backfillCompletedAt: null, backfillCursor: time }), false);
});
