import test from 'node:test';
import assert from 'node:assert/strict';
import { accountDay, type Meal } from '../src/lib/health';
import { dailyNutrition, parseTargets } from '../src/lib/nutrition-goals';

const day = '2026-06-02';
const plan = { effectiveFrom: day, calories: 2000, proteinG: 130, carbsG: 200, fatG: 70 };
const blank = { calories: null, proteinG: null, carbsG: null, fatG: null };
const meal: Meal = { id: 'a', meal: 'Lunch', summary: 'Test', date: day, portion: '', notes: '',
  calories: 500, proteinG: 45.1, carbsG: 100, fatG: 45 };
const log = { nutritionGoals: [plan], meals: [meal] };

test('totals only the selected date, including exact and over-target results', () => {
  const today = dailyNutrition({ ...log, meals: [meal, { ...meal, id: 'b' },
    { ...meal, id: 'c', date: '2026-06-01' }] }, day);
  assert.deepEqual(today.amounts.map(a => a.remaining), [1000, 39.8, 0, -20]);
  assert.equal(today.count, 2);
});
test('missing data affects one nutrient only, zero is known, removal restores balance', () => {
  const meals = [meal, { ...meal, id: 'b', calories: 0, proteinG: undefined, fatG: 0, carbsG: null }];
  const { amounts } = dailyNutrition({ ...log, meals }, day);
  assert.deepEqual(amounts.map(a => a.remaining), [1500, null, null, 25]);
  assert.equal(amounts[1].logged, 45.1);
  assert.equal(amounts[1].missing, 1);
  assert.equal(dailyNutrition(log, day).amounts[1].remaining, 84.9);
  assert.equal(dailyNutrition({ ...log, meals: [{ ...meal, calories: null }] }, day).amounts[0].logged, null);
});
test('starts empty, carries forward, supports independent edits and clearing without rewriting history', () => {
  const data = { ...log, nutritionGoals: [plan,
    { ...blank, effectiveFrom: '2026-06-04', proteinG: 120 },
    { ...blank, effectiveFrom: '2026-06-06' }] };
  assert.equal(dailyNutrition(data, '2026-06-01').hasGoal, false);
  assert.equal(dailyNutrition(data, day).amounts[0].remaining, 1500);
  assert.deepEqual(dailyNutrition(data, '2026-06-03').amounts.map(a => a.remaining), [2000, 130, 200, 70]);
  assert.deepEqual(dailyNutrition(data, '2026-06-05').amounts.map(a => a.remaining), [null, 120, null, null]);
  assert.equal(dailyNutrition(data, '2026-06-07').hasGoal, false);
  assert.equal(dailyNutrition({}, day).hasGoal, false);
});
test('rejects invalid targets or fields outside the four known keys', () => {
  assert.deepEqual(parseTargets(blank), blank);
  assert.ok(parseTargets({ ...blank, proteinG: 10.55, calories: 1 }));
  for (const v of [null, [], {}, plan, { ...blank, userId: 'extra' }, { ...blank, calories: 1.5 },
    ...[0, -1, Infinity, NaN, 0.001, 100001, '15', undefined].map(proteinG => ({ ...blank, proteinG }))])
    assert.equal(parseTargets(v), null);
});
test('uses midnight in the account timezone across seasons', () => {
  assert.equal(accountDay('America/Chicago', new Date('2026-06-02T04:59Z')), '2026-06-01');
  assert.equal(accountDay('America/Chicago', new Date('2026-06-02T05:00Z')), day);
  assert.equal(accountDay('America/Chicago', new Date('2026-12-02T05:30Z')), '2026-12-01');
});
