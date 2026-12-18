'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Target, Utensils } from 'lucide-react';
import { accountDay, formatDate } from '@/lib/health';
import { dailyNutrition, parseTargets } from '@/lib/nutrition-goals';
import { nutrientKeys } from '@/lib/journal';
import { useHealth } from './AppFrame';

type Amount = ReturnType<typeof dailyNutrition>['amounts'][number];
const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

function Balance({ item }: { item: Amount }) {
  const { label, unit, logged, remaining, goal, missing } = item;
  const amount = logged === null ? '—' : fmt(logged);
  const detail = goal === null ? 'No goal' : fmt(goal) + ' ' + unit + ' goal';
  const result = remaining === null ? null : remaining === 0 ? 'Goal met' :
    fmt(Math.abs(remaining)) + ' ' + unit + (remaining < 0 ? ' over' : ' left');
  return <div className="nutrient" data-key={item.key}>
    <span className="nutrient-name">{label}</span>
    <strong className={remaining != null && remaining < 0 ? 'goal-over' : ''}>
      {result ?? (missing ? 'Incomplete' : amount + ' ' + unit)}
    </strong>
    {goal != null && !missing && <div className="goal-track" aria-hidden="true">
      <i style={{ width: Math.min(100, 100 * (logged ?? 0) / goal) + '%' }} />
    </div>}
    {missing ? <>
      <small>{logged === null ? 'Unknown' : amount + ' ' + unit + ' known'} · {detail}</small>
      <small>{missing} {missing === 1 ? 'entry' : 'entries'} missing {label.toLowerCase()}</small>
    </> : <small>{goal === null ? 'Logged · No goal' : <>
      <span className="hos-reader">Logged </span>{amount} / {detail}</>}</small>}
  </div>;
}

function EditGoals({ amounts, close }: { amounts: Amount[]; close: () => void }) {
  const { data } = useHealth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const targets = parseTargets(Object.fromEntries(nutrientKeys.map(k =>
      [k, form.get(k) === '' ? null : Number(form.get(k))])));
    if (!targets) return setError('Use positive amounts, whole calories and up to two decimal places for grams.');
    setError('');
    start(async () => {
      try {
        const response = await fetch('/api/food/goals', {
          method: 'POST', headers: { 'Content-Type': 'application/json',
            'X-Health-Account': data.account, 'X-Health-Day': data.today },
          body: JSON.stringify(targets)
        });
        const result = await response.json();
        if (!response.ok || !result.ok) return setError(result.error || 'Check your targets.');
        start(() => { router.refresh(); close(); });
      } catch { setError('Save not confirmed. Refresh and check your goals.'); }
    });
  }
  return <dialog className="nutrition-dialog" aria-label="Daily nutrition goals"
    ref={node => { if (node && !node.open) node.showModal(); }}
    onCancel={e => { if (busy) e.preventDefault(); else close(); }}>
    <form className="hos-form" method="post" onSubmit={save}>
      <div><div className="hos-overline">Starting {formatDate(data.today, true)}</div>
        <h2>Daily nutrition goals</h2></div>
      <p className="hos-note">Set any of the four goals. They repeat each day across your devices.
        Clear a field to remove its goal. Earlier days stay the same.</p>
      <div className="goal-fields">{amounts.map(({ key, label, unit, goal }) =>
        <label key={key}>{label} ({unit})
          <input name={key} type="number" disabled={busy} defaultValue={goal ?? ''} placeholder="No goal"
            inputMode={key === 'calories' ? 'numeric' : 'decimal'}
            min={key === 'calories' ? 1 : 0.01} max={key === 'calories' ? 1000000 : 100000}
            step={key === 'calories' ? 1 : 0.01} />
        </label>)}</div>
      {error && <p role="alert">{error}</p>}
      <div className="hos-row">
        <button className="hos-action" disabled={busy}>{busy ? 'Saving…' : 'Save goals'}</button>
        <button type="button" className="hos-link" onClick={close} disabled={busy}>Cancel</button>
      </div>
    </form>
  </dialog>;
}

export function Nutrition({ day, art, food = false, editingMeal = false }: {
  day: string; art?: ReactNode; food?: boolean; editingMeal?: boolean;
}) {
  const { data } = useHealth();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const { amounts, count, hasGoal } = dailyNutrition(data, day);
  const { today, timezone } = data;
  const dashboard = Boolean(art);
  // Next keeps the health layout mounted. Recheck the account day when the dashboard stays open overnight.
  useEffect(() => {
    if (!dashboard || !timezone) return;
    const checkDay = () => {
      if (!document.hidden && accountDay(timezone) !== today) router.refresh();
    };
    const onVisible = () => { if (!document.hidden) router.refresh(); };
    checkDay();
    const interval = window.setInterval(checkDay, 60000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [dashboard, router, today, timezone]);

  const log = '/food?day=' + day;
  const heading = <><Utensils /><span>{art ? 'Nutrition' : 'Daily nutrition'}</span></>;
  return <>
    <section aria-label="Daily nutrition" className={art ? 'tile nutrition daily-food' : 'hos-pane daily-food'}>
      <div className="goals-head">
        {food ? <h2 className="tile-label">{heading}</h2> :
          <Link className="tile-label" href={log} aria-label="Open food log">{heading}<ArrowUpRight /></Link>}
        {data.source === 'database' && day === today && !editingMeal &&
          <button className="hos-link" type="button" onClick={() => setEditing(true)}>
            <Target />{hasGoal ? 'Edit goals' : 'Set goals'}</button>}
        {day !== today && <small>{formatDate(day, true)}</small>}
      </div>
      {art && <Link className="still" href={log} aria-label="Log food" tabIndex={-1}>{art}</Link>}
      {count === 0 && <p className="hos-note no-meals">No meals logged{hasGoal ? ' · Full targets remaining' : ''}</p>}
      {(count > 0 || hasGoal || !art) && <div className="goal-grid" aria-live="polite">
        {amounts.map(item => <Balance item={item} key={item.key} />)}
      </div>}
    </section>
    {editing && <EditGoals amounts={amounts} close={() => setEditing(false)} />}
  </>;
}
