'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type ChangeEvent } from 'react';
import { Camera, Images, Sparkles, ChevronRight } from 'lucide-react';
import { prepare } from '@/lib/prepare-photo';
import { mealDraft, parseEstimate, type MealEstimate } from '@/lib/meal-photo';
import { formatDate, type Meal } from '@/lib/health';
import { nutrientKeys, nutrients } from '@/lib/journal';
import { useHealth } from './AppFrame';

export function MealPhoto({ day, close, useDraft }: {
  day: string; close: () => void; useDraft: (draft: Partial<Meal>) => void;
}) {
  const { data } = useHealth();
  const [photo, setPhoto] = useState<Awaited<ReturnType<typeof prepare>>>();
  const [details, setDetails] = useState('');
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [estimate, setEstimate] = useState<MealEstimate>();
  const [excluded, setExcluded] = useState<number[]>([]);
  const [percent, setPercent] = useState(100);
  const items = estimate?.items.filter((_, i) => !excluded.includes(i)) ?? [];
  const draft = items.length ? mealDraft(items, percent) : null;
  const ready = data.ai === 'server' || data.ai === 'personal';

  function reset() {
    setPhoto(undefined); setDetails(''); setApproved(false); setEstimate(undefined);
    setExcluded([]); setPercent(100); setError('');
  }
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    reset();
    if (!file.type.startsWith('image/')) return setError('Choose a photo of your meal.');
    setBusy('Preparing photo…');
    try { setPhoto(await prepare(file)); }
    catch { setError('Could not prepare this picture. Try a smaller JPEG or take a screenshot.'); }
    finally { setBusy(''); }
  }
  async function analyze() {
    if (!photo || busy || !approved || !ready) return;
    setBusy('Estimating foods and portions…');
    setError(''); setApproved(false);
    try {
      const body = new FormData();
      body.set('file', photo.file);
      body.set('kind', 'meal');
      body.set('details', details.trim());
      body.set('reviewed', 'yes');
      const response = await fetch('/api/assistant', { method: 'POST', headers: { 'X-Health-Account': data.account }, body });
      const result = await response.json();
      if (!response.ok) return setError(result.error || 'Could not estimate this meal.');
      const checked = parseEstimate(result.estimate);
      if (!checked) return setError('No foods identified. Try another photo or log manually.');
      setEstimate(checked);
    } catch { setError('Could not get an estimate. No entry was saved.'); }
    finally { setBusy(''); }
  }
  return <section className="hos-pane hos-stack meal-camera">
    <div className="hos-between">
      <h2>{estimate ? 'Review estimates' : 'Meal photo'} · {formatDate(day)}</h2>
      <button type="button" className="hos-link" onClick={close} disabled={!!busy}>Cancel</button>
    </div>
    {!ready ? <p>Connect OpenAI in <Link className="hos-link" href="/ask">Ask Health OS</Link> to estimate a meal.
      You can still log food manually.</p> : <>
      {!photo && <>
        <p>Show the full plate in good light. Keep faces and personal details out of the frame.</p>
        <div className="journal-choose">
          <label><Camera />Take photo<input type="file" capture="environment" accept="image/*" disabled={!!busy} onChange={choose} /></label>
          <label><Images />Choose photo<input type="file" accept="image/*" disabled={!!busy} onChange={choose} /></label>
        </div>
        <p className="hos-note">Preview the picture before sharing. Health OS saves only the entry you approve.</p>
      </>}
      {photo && <>
        <Image className="journal-preview" src={photo.preview} width={640} height={400} alt="Meal to review" unoptimized />
        <button type="button" disabled={!!busy} className="hos-link" onClick={reset}>Change photo</button>
        {!estimate ? <div className="hos-form">
          <label>Portions and ingredients (optional)
            <textarea rows={2} maxLength={400} value={details} disabled={!!busy}
              placeholder="For example, 6 oz chicken, rice and a tablespoon of olive oil"
              onChange={e => { setDetails(e.target.value); setApproved(false); }} />
          </label>
          <p className="hos-note">Describe the full plate. You can adjust how much you ate after the estimate.
            A picture can miss oils, sauces and portion sizes.</p>
          <label className="journal-consent"><input type="checkbox" checked={approved} disabled={!!busy}
            onChange={e => setApproved(e.target.checked)} />
            Share this photo and the details above with OpenAI for one estimate. API charges may apply.</label>
          <button className="hos-action" type="button" onClick={analyze} disabled={!approved || !!busy}>
            <Sparkles />Estimate meal</button>
        </div> : <>
          <p className="hos-note">Keep the foods you ate. Amounts below are estimated for the full portions shown.</p>
          {estimate.items.map((item, i) => <label className="journal-consent journal-row" key={i}>
            <input type="checkbox" checked={!excluded.includes(i)}
              onChange={e => setExcluded(e.target.checked ? excluded.filter(n => n !== i) : [...excluded, i])} />
            <span><b>{item.food}</b> · {item.portion}<br />
              {item.calories} kcal · {item.proteinG} g protein · {item.carbsG} g carbs · {item.fatG} g fat</span>
          </label>)}
          <p className="hos-note">{estimate.uncertainty || 'Check portions, oils and hidden ingredients.'}</p>
          <label className="meal-share">Amount eaten · {percent}% of selected foods
            <input aria-label="Percentage eaten" type="range" min={1} max={100} step={1} value={percent}
              onChange={e => setPercent(e.target.valueAsNumber)} /></label>
          <div className="hos-tags">{[25, 50, 75, 100].map(n =>
            <button key={n} type="button" aria-pressed={percent === n} onClick={() => setPercent(n)}>{n}%</button>)}</div>
          {draft ? <div className="meal-estimates" aria-live="polite">
            {nutrientKeys.map(k => <div key={k}><span>{nutrients[k]}</span>
              <strong>{draft[k]} {k === 'calories' ? 'kcal' : 'g'}</strong></div>)}
          </div> : <p>Select at least one food.</p>}
          <p className="hos-note">You can edit the food, meal type, serving and totals before saving.</p>
          <button type="button" className="hos-action" disabled={!draft} onClick={() => { if (draft) useDraft(draft); }}>
            Review food entry <ChevronRight /></button>
        </>}
      </>}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
    {!estimate && <button className="hos-link" type="button" disabled={!!busy} onClick={() => useDraft({})}>Enter manually</button>}
  </section>;
}
