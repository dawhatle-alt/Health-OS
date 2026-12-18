'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { MealPhoto } from './MealPhoto';
import { Heading, useHealth } from './AppFrame';
import { formatDate, offset, requestedDay, type Meal } from '@/lib/health';
import { nutrientKeys, nutrients, totals } from '@/lib/journal';

export function Food() {
  const { data } = useHealth();
  const router = useRouter();
  const requested = useSearchParams().get('day');
  const [day, setDay] = useState(() => requestedDay(requested, data.today) ?? data.today);
  const [draft, setDraft] = useState<Partial<Meal> | null>(null);
  const [camera, setCamera] = useState(false);
  const editing = !!draft || camera;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const all = data.meals ?? [];
  const meals = all.filter(m => m.date === day);
  const writable = data.source === 'database';
  const recent = all.filter((m, i) => all.findIndex(item => item.summary === m.summary) === i).slice(0, 5);

  function move(date: string) {
    if (!date || date > data.today) return;
    setDay(date);
    setMessage('');
  }
  async function change(payload: unknown, success: string) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/food', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Health-Account': data.account },
        body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) return setMessage(result.details?.[0]?.message ?? result.error ?? 'Check your entry.');
      setDraft(null);
      setMessage(success);
      router.refresh();
    } catch { setMessage('Save not confirmed. Refresh the log before trying again.'); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(nutrientKeys.map(k => [k, form.get(k) === '' ? null : Number(form.get(k))]));
    void change({ ...Object.fromEntries(form), ...values, id: draft?.id, date: day }, 'Food log updated.');
  }
  return <>
    <Heading label="Daily nutrition" action={writable && !editing &&
      <div className="hos-row">
        <button className="hos-action" onClick={() => { setCamera(true); setMessage(''); }}><Camera />Meal photo</button>
        <button className="hos-link" onClick={() => { setDraft({}); setMessage(''); }}><Plus />Log food</button>
      </div>}>Food</Heading>
    <div className="hos-between">
      <div className="hos-row">
        <button className="hos-round" aria-label="Previous day" disabled={editing || day <= '1900-01-01'}
          onClick={() => move(offset(day, -1))}><ChevronLeft /></button>
        <input type="date" aria-label="Food log date" max={data.today} min="1900-01-01" value={day} disabled={editing}
          onChange={e => move(e.target.value)} />
        <button className="hos-round" aria-label="Next day" disabled={editing || day >= data.today}
          onClick={() => move(offset(day, 1))}><ChevronRight /></button>
      </div>
      <button className="hos-link" disabled={editing} onClick={() => move(data.today)}>Today</button>
    </div>
    <div className="journal-totals">{totals(meals).map(t => <section className="hos-pane" key={t.key}>
      <div className="hos-overline">{t.label}</div>
      <strong>{t.total ?? '—'} <small>{t.unit}</small></strong>
      {t.missing > 0 && <p className="hos-note">{t.missing} missing</p>}
    </section>)}</div>
    <div className="journal-columns">
      <section className="hos-pane hos-stack">
        <div className="hos-between"><h2>{formatDate(day, true)}</h2><span>{meals.length} {meals.length === 1 ? 'entry' : 'entries'}</span></div>
        {!meals.length && <p className="hos-note">No meals logged for this day. Enter amounts for the portion you ate.</p>}
        {meals.map(m => <article key={m.id} className="journal-row">
          <div className="hos-between"><h3>{m.meal} · {m.summary}</h3>{writable &&
            <button className="hos-link" disabled={editing} onClick={() => { setDraft(m); setMessage(''); }}>Edit</button>}</div>
          <p>{[m.portion, ...totals([m]).filter(t => t.total != null).map(t =>
            t.total + ' ' + t.unit + (t.key === 'calories' ? '' : ' ' + t.label.toLowerCase()))].filter(Boolean).join(' · ')}</p>
          {m.notes && <p className="hos-note">{m.notes}</p>}
        </article>)}
        <p className="hos-note">Totals include entered amounts only. Blanks are unknown.</p>
        {writable && !editing && recent.length > 0 && <>
          <h3>Log again</h3><div className="hos-tags">{recent.map(m => <button key={m.id}
            onClick={() => { setDraft({ ...m, id: undefined, notes: '' }); setMessage(''); }}>{m.summary}</button>)}</div>
        </>}
      </section>
      {camera ? <MealPhoto day={day} close={() => setCamera(false)} useDraft={entry => {
        setDraft(entry); setCamera(false);
      }} /> : draft ? <form className="hos-pane hos-form" method="post" onSubmit={save}>
        <h2>{draft.id ? 'Edit entry' : 'Log food'} · {formatDate(day)}</h2>
        {draft.notes?.startsWith('Photo estimate') && <p className="hos-note">
          Check these estimates for the portion you ate. Editing the description or portion does not recalculate the numbers.
          Only this entry is saved, without the photo.</p>}
        <label>Meal<select name="meal" defaultValue={draft.meal}>
          {['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Meal'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Food or drink<input name="summary" required maxLength={180} defaultValue={draft.summary} placeholder="Greek yogurt with blueberries" /></label>
        <label>Portion<input name="portion" maxLength={100} defaultValue={draft.portion} placeholder="1 bowl" /></label>
        <div className="journal-fields">{nutrientKeys.map(k => <label key={k}>{nutrients[k]} ({k === 'calories' ? 'kcal' : 'g'})
          <input name={k} type="number" inputMode="decimal" min={0} step={k === 'calories' ? 1 : 'any'}
            max={k === 'calories' ? 1000000 : 100000} defaultValue={draft[k] ?? ''} /></label>)}</div>
        <label>Notes<textarea rows={2} name="notes" defaultValue={draft.notes} maxLength={2000} /></label>
        <div className="hos-row"><button className="hos-action" disabled={busy}>Save entry</button>
          <button type="button" disabled={busy} onClick={() => { setDraft(null); setMessage(''); }}>Cancel</button>
          {draft.id && <button type="button" disabled={busy} onClick={() => {
            if (confirm('Delete this food entry from your log?')) void change({ remove: draft.id }, 'Entry removed.');
          }}>Delete</button>}</div>
      </form> : <section className="hos-pane hos-stack"><h2>Week through {formatDate(day)}</h2>
        <p className="hos-note">Logged amounts · * means some entries are missing that amount</p>
        {Array.from({ length: 7 }, (_, i) => {
          const date = offset(day, -i);
          const [calories, protein] = totals(all.filter(m => m.date === date));
          return <button className="journal-week" key={date} onClick={() => move(date)}>
            <b>{formatDate(date)}</b>{[calories, protein].map(t => <span key={t.key}>{t.total ?? '—'} {t.unit}
              {t.key === 'proteinG' && ' protein'}{t.missing > 0 && '*'}</span>)}</button>;
        })}
      </section>}
    </div>
    <p className="journal-message" role="status">{message}</p>
  </>;
}
