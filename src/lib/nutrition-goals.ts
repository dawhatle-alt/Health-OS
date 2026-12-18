import type { NutritionTargets, Snapshot } from './health';
import { nutrientKeys, totals } from './journal';

export function parseTargets(input: unknown): NutritionTargets | null {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== nutrientKeys.length) return null;
  const targets = input as NutritionTargets;
  for (const key of nutrientKeys) {
    if (!Object.hasOwn(targets, key)) return null;
    const n = targets[key];
    if (n === null) continue;
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 ||
        (key === 'calories' ? n > 1000000 || !Number.isInteger(n) :
          n > 100000 || Number(n.toFixed(2)) !== n)) return null;
  }
  return targets;
}

// The snapshot orders changes by effective date. A cleared day must stop the prior plan.
export function dailyNutrition(data: Pick<Snapshot, 'meals' | 'nutritionGoals'>, day: string) {
  const plan = data.nutritionGoals?.findLast(g => g.effectiveFrom <= day);
  const meals = (data.meals ?? []).filter(m => m.date === day);
  const amounts = totals(meals).map(item => {
    const goal = plan?.[item.key] ?? null;
    // With no meals, nothing has been logged. A blank on an existing meal is unknown.
    const logged = meals.length ? item.total : 0;
    const remaining = goal === null || item.missing || logged === null ? null : Number((goal - logged).toFixed(2));
    return { ...item, logged, goal, remaining };
  });
  return { amounts, count: meals.length, hasGoal: amounts.some(item => item.goal !== null) };
}
