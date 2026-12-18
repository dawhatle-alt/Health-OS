import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEstimate, mealDraft } from '../src/lib/meal-photo';
import { totals } from '../src/lib/journal';

const oats = { food: 'Oats', portion: '1 bowl', calories: 301, proteinG: 9.8, carbsG: 51.4, fatG: 5.8 };
const banana = { food: 'Banana', portion: '1 medium', calories: 105, proteinG: 1.4, carbsG: 27, fatG: 0.4 };

test('accepts a meal with complete energy and macro estimates, drops other data', () => {
  const result = parseEstimate({ items: [{ ...oats, extras: 'ignore' }, banana], uncertainty: 'Unclear bowl size' });
  assert.deepEqual(result?.items, [oats, banana]);
  assert.ok(parseEstimate({ items: [{ ...banana, fatG: 0 }], uncertainty: '' }));
});

test('no meal, invalid portions and incomplete macros do not become a draft', () => {
  for (const items of [[], [null], [{ ...oats, food: ' ' }], [{ ...oats, portion: '' }],
    [{ ...oats, proteinG: null }], [{ ...oats, calories: 15.5 }], [{ ...oats, fatG: -1 }],
    [{ ...oats, carbsG: Infinity }], Array(13).fill(oats)]) {
    assert.equal(parseEstimate({ items, uncertainty: '' }), null);
  }
  for (const n of [0, 150, -1, 2.5, NaN]) assert.throws(() => mealDraft([oats], n));
  assert.throws(() => mealDraft([], 100));
});

test('adjustment applies to included foods and rounds only after totaling', () => {
  const half = mealDraft([oats, banana], 50);
  assert.deepEqual([half.calories, half.proteinG, half.carbsG, half.fatG], [203, 5.6, 39.2, 3.1]);
  assert.match(half.portion, /50%/);
  const one = mealDraft([banana], 100);
  assert.equal(one.calories, 105);
  assert.doesNotMatch(one.notes, /Oats/);
  const meal = { ...half, id: 'demo', date: '2026-01-01' };
  assert.deepEqual(totals([meal]).map(row => row.total), [203, 5.6, 39.2, 3.1]);
});

test('a large plate fits existing food log fields and excludes image data', () => {
  const large = mealDraft(Array(12).fill({ ...oats, food: 'a'.repeat(80), portion: 'b'.repeat(80) }), 100);
  assert.ok(large.summary.length <= 180 && large.portion.length <= 100 && large.notes.length <= 2000);
  assert.deepEqual(Object.keys(large).sort(), ['calories','carbsG','fatG','meal','notes','portion','proteinG','summary']);
});
