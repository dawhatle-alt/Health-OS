import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeVitals } from '../src/lib/health';
import { identity, parseScale, scaleHeader, scaleSeries, validWeighIn, withScaleWeights } from '../src/lib/scale';

const today = '2025-01-02';
const line = '"01/02/2025, 12:05\u202fAM",160.0lb,23,20%,128lb,15%,5,55%,44%,118lb,6lb,16%,1600kcal,40,75bpm';
const read = (...rows: string[]) => parseScale([scaleHeader,...rows].join('\r\n'), today);
const sample = read(line).rows[0];

test('scale export keeps wall times, units, omitted values and pulse distinct', () => {
  assert.equal(sample.taken, today + 'T00:05');
  assert.equal(sample.weightLb, 160);
  assert.equal(sample.waterPct, 55);
  assert.equal(sample.proteinPct, 16);
  assert.equal(sample.pulseBpm, 75);
  assert.equal(read(line.replace('AM','PM')).rows[0].taken, today + 'T12:05');
  assert.equal(read(line.replace('75bpm','--')).rows[0].pulseBpm, null);
  assert.equal(read(line.replace('12:05','9:05').replace('AM','PM')).rows[0].taken, today + 'T21:05');
});
test('normalized repeats are skipped, distinct same-minute readings remain', () => {
  const { rows, duplicates } = read(line,line.replace('160.0','160'),line.replace('75bpm','--'),line.replace('160.0','161'));
  assert.equal(duplicates, 1);
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map(identity)).size, 3);
  assert.equal(identity(sample),'2025-01-02T00:05|160|23|20|128|15|5|55|44|118|6|16|1600|40|75');
});
test('malformed rows, dates, units or arbitrary fields cannot silently enter the log', () => {
  for (const broken of ['bad',line.replace('160.0lb','72kg'),line.replace('01/02','02/30'),
    line.replace('01/02','01/03'),line.replace('20%','120%'),line.replace('12:05','13:05'),line + ',']) {
    assert.throws(() => read(line,broken));
  }
  for (const v of [{ ...sample, userId: 'x' }, { ...sample, weightLb: null }, { ...sample, bmi: '23' },
    { ...sample, taken: '2025-01-02T24:00' }, { ...sample, waterPct: Infinity }])
    assert.equal(validWeighIn(v,today),false);
});
test('latest scale weight feeds daily trends without changing resting pulse or manual weight', () => {
  const metrics = withScaleWeights([{ date: today, restingHeartRateBpm: 56 }], [sample, { ...sample, weightLb: 155 }]);
  assert.deepEqual(metrics, [{ date: today, restingHeartRateBpm: 56, weightLb: 160 }]);
  assert.equal(mergeVitals(metrics,[{ id:'a', measuredAt:today, weightLb: 158 }])[0].weightLb,158);
});
test('monthly chart counts each day once, uses latest known value, and skips missing days', () => {
  const readings = [{ ...sample, taken:today+'T13:10', weightLb: 170, pulseBpm:null }, sample,
    { ...sample, taken:'2025-01-01T08:45', weightLb: 150, pulseBpm:null }];
  assert.deepEqual(scaleSeries(readings,'weightLb','2025-01-01',today,true),[{date:'2025-01',value:160,n:2}]);
  assert.deepEqual(scaleSeries(readings,'pulseBpm','2025-01-01',today,false),[{date:today,value:75,n:1}]);
});
