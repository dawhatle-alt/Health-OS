import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreSeries, scoreScale, period, dailyScores } from '../src/lib/score-series';
import { calendar, offset, requestedDay, type Reading } from '../src/lib/health';

const end = '2026-01-19';

test('7D and 30D retain individual scores without substituting zeros', () => {
  const rows: Reading[] = [
    { date: offset(end, -2), sleepScore: 67 },
    { date: end, readinessScore: 0 }
  ];
  for (const span of [7, 30] as const) {
    const points = scoreSeries(rows, end, span);
    assert.equal(points.length, span);
    assert.equal(points.at(-3)?.sleepScore.value, 67);
    assert.equal(points.at(-2)?.sleepScore.value, null);
    assert.deepEqual(points.at(-1)?.readinessScore, { value: 0, count: 1 });
  }
});

test('90D groups weeks back from the selected day and counts each score independently', () => {
  const weekly = scoreSeries([
    { date: offset(end, -7), sleepScore: 50, readinessScore: 34 },
    { date: offset(end, -6), sleepScore: 80, readinessScore: null },
    { date: end, sleepScore: 85, readinessScore: 71 }
  ], end, 90);
  assert.equal(weekly.length, 13);
  assert.equal(weekly[0].rows.length, 6);
  const last = weekly.at(-1)!;
  assert.equal(period(last), 'Jan 13–19, 2026');
  assert.deepEqual(last.sleepScore, { value: 82.5, count: 2 });
  assert.deepEqual(last.readinessScore, { value: 71, count: 1 });
  assert.equal(weekly.at(-2)?.sleepScore.value, 50);
  assert.equal(weekly.at(-3)?.readinessScore.value, null);
});

test('a rolling year keeps partial calendar months, leap days and all drill-down dates', () => {
  for (const date of [end, '2024-02-29', '2024-10-01', '2025-02-28', '2025-12-31']) {
    const monthly = scoreSeries([], date, 365);
    assert.ok(monthly.every(g => g.start.slice(0, 7) === g.end.slice(0, 7)));
    const days = monthly.flatMap(dailyScores);
    assert.deepEqual(days.map(d => d.start), Array.from({ length: 365 }, (_, i) => offset(date, i - 364)));
    assert.equal(days.at(-1)?.end, date);
  }
  const monthly = scoreSeries([{ date: '2024-02-29', sleepScore: 86 }], '2024-03-10', 365);
  assert.equal(monthly.at(-2)?.sleepScore.value, 86);
  assert.equal(monthly.at(-2)?.rows.length, 29);
  assert.equal(period(monthly.at(-1)!), 'Mar 1–10, 2024');
});

test('the shared scale includes both scores, even for sparse or flat windows', () => {
  assert.deepEqual(scoreScale(scoreSeries([], end, 30)), [0, 50, 100]);
  for (const [sleepScore, readinessScore] of [[0,100], [22,85], [99,99], [73,71], [0,0]]) {
    const [low, middle, high] = scoreScale(scoreSeries([{ date: end, sleepScore, readinessScore }], end, 30));
    assert.ok(low >= 0 && low <= Math.min(sleepScore, readinessScore));
    assert.ok(high <= 100 && high >= Math.max(sleepScore, readinessScore));
    assert.equal(middle - low, high - middle);
    assert.ok(high > low);
  }
});

test('dashboard links keep an empty day selected and reject invalid or future dates', () => {
  const day = requestedDay('2026-01-18', end);
  assert.equal(day, '2026-01-18');
  const week = calendar([{ date: '2026-01-17', steps: 1280 }], day!, 7);
  assert.deepEqual(week.at(-1), { date: '2026-01-18' });
  assert.equal(week.at(-2)?.steps, 1280);
  assert.equal(requestedDay('2024-02-29', end), '2024-02-29');
  for (const date of [null, '', '2025-02-29', '2025-13-01', '2026-1-1', '2026-01-20', '1899-12-31']) {
    assert.equal(requestedDay(date, end), undefined);
  }
});
