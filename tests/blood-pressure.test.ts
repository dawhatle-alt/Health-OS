import test from 'node:test';
import assert from 'node:assert/strict';
import { clockLabel, dailyPressure, newReadings, pressureCSV, pressureError, pressureKey, sharesVitalDate } from '../src/lib/blood-pressure';
import { mergeVitals } from '../src/lib/health';

const today = '2025-02-01';
const header = ['\uFEFFDate', 'Time', 'SYS(mmHg)', 'DIA(mmHg)', 'Pulse(Beats/Min)', 'Note'];
const sample = ['Feb 29, 2024', '12:02 AM', '124', '82', '65', 'first, seated'];

test('monitor export preserves wall time, calendar day, pulse and quoted note', () => {
  const [a, b] = pressureCSV([header, sample, ['2025-01-01', '12:03 pm', '120', '79', '', '']], today);
  assert.deepEqual(a, { date: '2024-02-29', time: '00:02', sys: 124, dia: 82, pulse: 65, notes: 'first, seated' });
  assert.equal(clockLabel(a.time), '12:02 AM');
  assert.equal(clockLabel(b.time), '12:03 PM');
  assert.equal(b.pulse, null);
  const [c] = pressureCSV([['Date', 'Time', 'sys', 'dia'], [today, '22:05', '119', '73']], today);
  assert.equal(clockLabel(c.time), '10:05 PM');
  assert.equal(c.notes, '');
});

test('distinct same-minute readings survive and repeat exports preserve corrections', () => {
  const [a] = pressureCSV([header, sample], today);
  const b = { ...a, dia: 81 }, c = { ...a, pulse: 66 };
  const first = newReadings([a, b, a, c, { ...a, notes: 'other' }], new Set());
  assert.deepEqual(first, [a, b, c]);
  const corrected = { ...a, sys: 123 };
  const stored = new Set([...first, corrected].map(pressureKey));
  assert.deepEqual(newReadings([...first, corrected], stored), []);
  const next = { ...a, time: '00:03' };
  assert.deepEqual(newReadings([a, next, next], stored), [next]);
});

test('a malformed reading stops the preview with its row number', () => {
  for (const [index, value] of [[0, 'Feb 29, 2023'], [0, '2025-02-02'], [1, '0:02 PM'], [1, '24:30'],
    [2, ''], [2, '82'], [3, '2.4'], [4, '0'], [4, 'NaN']] as const) {
    const invalid = [...sample]; invalid[index] = value;
    assert.throws(() => pressureCSV([header, sample, invalid], today), /Row 3/);
  }
  assert.throws(() => pressureCSV([header, sample.slice(0, 3)], today), /Row 2/);
  assert.throws(() => pressureCSV([header], today), /readings/);
  assert.throws(() => pressureCSV([['Date', 'Time', 'sys', 'sys'], sample], today), /Expected/);
  const [a] = pressureCSV([header, sample], today);
  assert.ok(pressureError({ ...a, notes: 'a'.repeat(2001) }, today));
});

test('daily means use complete pairs, retain raw readings and leave resting heart rate alone', () => {
  const earlier = '2025-01-25';
  const vitals = [
    { id: 'x', measuredAt: today, systolicBp: 123, diastolicBp: 83, cuffPulseBpm: 73 },
    { id: 'y', measuredAt: today, systolicBp: 120, diastolicBp: 80, cuffPulseBpm: 68 },
    { id: 'z', measuredAt: earlier, systolicBp: 112, diastolicBp: 74, cuffPulseBpm: 66 },
    { id: 'w', measuredAt: today, weightLb: 155, systolicBp: 111 }
  ];
  assert.deepEqual(dailyPressure(vitals), [
    { date: earlier, count: 1, systolicBp: 112, diastolicBp: 74 },
    { date: today, count: 2, systolicBp: 121.5, diastolicBp: 81.5 }
  ]);
  assert.deepEqual(mergeVitals([{ date: today, restingHeartRateBpm: 55 }], vitals), [
    { date: earlier, systolicBp: 112, diastolicBp: 74 },
    { date: today, weightLb: 155, restingHeartRateBpm: 55, systolicBp: 121.5, diastolicBp: 81.5 }
  ]);
  assert.equal(vitals[0].systolicBp, 123);
});

test('a combined vital keeps its date locked through repeated edits', () => {
  const pair = { systolicBp: 120, diastolicBp: 80, weightLb: null, sleepHours: null };
  assert.equal(sharesVitalDate(pair), false);
  for (const extra of [{ weightLb: 165 }, { sleepHours: 0 }, { restingHeartRateBpm: 55 }, { waistIn: 35 }, { bodyFatPct: 21 }]) {
    const original = { ...pair, ...extra };
    const afterEdit = { ...original, bpTime: '12:15', cuffPulseBpm: 63 };
    assert.equal(sharesVitalDate(original), true);
    assert.equal(sharesVitalDate(afterEdit), true);
  }
});
