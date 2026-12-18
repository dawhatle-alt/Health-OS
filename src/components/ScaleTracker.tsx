'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Plus, Upload } from 'lucide-react';
import { formatDate, offset } from '@/lib/health';
import { identity, keys, parseScale, scaleFields, scaleSeries, validWeighIn,
  type ScaleKey, type ScaleRow, type WeighIn } from '@/lib/scale';
import { Heading, useHealth } from './AppFrame';

const fmt = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
function amount(value: number | null, key: ScaleKey) {
  const unit = scaleFields[key].unit;
  return value === null ? '—' : fmt(value) + (unit === '%' ? '%' : unit ? ' ' + unit : '');
}
function stamp(s: string) {
  const h = +s.slice(11, 13);
  return formatDate(s.slice(0, 10), true) + ' · ' + (h % 12 || 12) + s.slice(13) + (h < 12 ? ' AM' : ' PM');
}

function Plot({ rows, metric, days }: { rows: ScaleRow[]; metric: ScaleKey; days: number }) {
  const [cursor, setCursor] = useState<number>();
  const last = rows[0].taken.slice(0, 10);
  const monthly = days === 0 || days > 90;
  const start = days ? offset(last, 1 - days) : rows[rows.length - 1].taken.slice(0, 10);
  const points = scaleSeries(rows, metric, start, last, monthly);
  if (!points.length) return <p className="hos-note">No {scaleFields[metric].label.toLowerCase()} recorded in this range.</p>;
  const index = Math.min(cursor ?? points.length - 1, points.length - 1);
  const current = points[index];
  const label = (s: string) => monthly
    ? new Date(s.slice(0, 7) + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    : formatDate(s, true);
  const min = Math.min(...points.map(p => p.value)), max = Math.max(...points.map(p => p.value));
  const t = (date: string) => Date.parse(monthly ? date.slice(0, 7) + '-01' : date);
  const x = (i: number) => t(last) === t(start) ? 300 : 5 + 590 * (t(points[i].date) - t(start)) / (t(last) - t(start));
  const y = (i: number) => min === max ? 80 : 150 - 140 * (points[i].value - min) / (max - min);
  const path = points.map((p, i) => ((i === 0 || t(p.date) - t(points[i-1].date) > (monthly ? 32 : 1) * 86400000)
    ? 'M' : 'L') + x(i) + ',' + y(i)).join(' ');
  const summary = label(current.date) + ' · ' + amount(current.value, metric) +
    (monthly ? ' · ' + current.n + (current.n === 1 ? ' day' : ' days') : '');
  return <>
    <div className="hos-between"><strong aria-live="polite">{summary}</strong>
      <small>{monthly ? 'Monthly averages' : 'Latest reading each day'}</small></div>
    <div className="sc-plot">
      <div><span>{fmt(max)}</span>{min !== max && <span>{fmt(min)}</span>}</div>
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        {[10,80,150].map(v => <path key={v} d={'M0 ' + v + 'H600'} stroke="var(--grid)" strokeDasharray="4 4"/>)}
        <path d={path} stroke="var(--tone)" fill="none" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
        {points.map((p,i) => <circle key={p.date} cx={x(i)} cy={y(i)} r={3.4} fill="var(--tone)" />)}
        <path d={'M' + x(index) + ' 0v160'} stroke="var(--hot)" strokeDasharray="4 3"/>
        <circle cx={x(index)} cy={y(index)} r="6" fill="var(--hot)" />
      </svg>
    </div>
    <div className="hos-between"><small>{label(start)}</small><small>{label(last)}</small></div>
    {points.length > 1 && <label className="sc-explore">Explore readings
      <input type="range" min={0} max={points.length - 1} value={index} aria-valuetext={summary}
        onChange={e => setCursor(e.target.valueAsNumber)}/></label>}
    {monthly && <p className="hos-note">Each measured day counts once using its latest available value. The first and last month can be partial.</p>}
  </>;
}

function Details({ row }: { row: WeighIn }) {
  return <dl className="sc-details">{keys.map(k => <div key={k}>
    <dt>{scaleFields[k].label}</dt><dd>{amount(row[k], k)}</dd>
  </div>)}</dl>;
}

function ScaleInput({ rows, account, mode, finish }: {
  rows: ScaleRow[]; account: string; mode: 'csv' | 'manual'; finish: (message: string) => void;
}) {
  const { data } = useHealth();
  const [pending, setPending] = useState<WeighIn[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function choose(file?: File) {
    if (!file || busy) return;
    setPending([]); setSkipped(0); setError(''); setBusy(true);
    try {
      if (file.size > 2000000) throw Error('Choose a CSV under 2 MB.');
      const parsed = parseScale(await file.text(), data.today);
      const existing = new Set(rows.map(identity));
      const fresh = parsed.rows.filter(row => !existing.has(identity(row))).sort((a,b) => b.taken.localeCompare(a.taken));
      setSkipped(parsed.duplicates + parsed.rows.length - fresh.length);
      setPending(fresh);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read this CSV.'); }
    finally { setBusy(false); }
  }
  async function save(values: WeighIn[]) {
    if (busy || !values.length || account !== data.account) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/scale', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Health-Account': account },
        body: JSON.stringify({ rows: values, source: mode, reviewed: true })
      });
      const result = await response.json();
      if (!response.ok) return setError(result.error || 'Check your readings.');
      finish(result.count + (result.count === 1 ? ' reading saved' : ' readings saved') +
        ' · ' + (skipped + result.skipped) + (skipped + result.skipped === 1 ? ' duplicate skipped.' : ' duplicates skipped.'));
    } catch { setError('Save not confirmed. Refresh and check your history.'); }
    finally { setBusy(false); }
  }
  function manual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const row = { taken: f.get('date') + 'T' + f.get('time'),
      ...Object.fromEntries(keys.map(k => [k, f.get(k) === '' ? null : Number(f.get(k))])) };
    if (!validWeighIn(row, data.today)) return setError('Check the date, time, weight and measurements.');
    void save([row]);
  }
  return <section className="hos-pane hos-stack">
    <div className="hos-between"><h2>{mode === 'csv' ? 'Review scale export' : 'Add a weigh-in'}</h2>
      <button className="hos-link" disabled={busy} onClick={() => finish('')}>Cancel</button></div>
    {mode === 'csv' ? <>
      <p>Choose the original CSV with Time, Weight (lb), BMI and body composition. The preview runs on this device.
        Only new readings are saved after confirmation. The original file stays on your device.</p>
      <label className="hos-action sc-upload"><Upload />Choose CSV
        <input type="file" disabled={busy} accept=".csv,text/csv" onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; void choose(file);
        }} /></label>
      {(pending.length > 0 || skipped > 0) && <p role="status">{pending.length} new · {skipped} {skipped === 1 ? 'duplicate' : 'duplicates'} skipped</p>}
      {pending.length > 0 && <>
        <p>{stamp(pending[pending.length - 1].taken)} through {stamp(pending[0].taken)}</p>
        <details><summary>Preview newest reading</summary><Details row={pending[0]} /></details>
        <button className="hos-action" disabled={busy} onClick={() => void save(pending)}>
          Import {pending.length} {pending.length === 1 ? 'reading' : 'readings'}</button>
      </>}
    </> : <form className="hos-form" method="post" onSubmit={manual}>
      <p className="hos-note">Use the time displayed by your scale. Only date, time and weight are required.</p>
      <div className="sc-fields">
        <label>Date<input type="date" name="date" required min="1900-01-01" max={data.today} defaultValue={data.today}/></label>
        <label>Time<input type="time" name="time" required /></label>
        {keys.map(k => <label key={k}>{scaleFields[k].label} {scaleFields[k].unit && '(' + scaleFields[k].unit + ')'}
          <input type="number" name={k} required={k === 'weightLb'} step=".001" inputMode="decimal"
            min={k === 'weightLb' ? 0.001 : 0} max={scaleFields[k].max} />
        </label>)}
      </div>
      <button className="hos-action" disabled={busy}>Save reading</button>
    </form>}
    {busy && <p role="status">Working…</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function ScaleTracker({ rows, account }: { rows: ScaleRow[]; account: string }) {
  const { data } = useHealth();
  const router = useRouter();
  const search = useSearchParams();
  const [mode, setMode] = useState<'csv' | 'manual' | null>(search.get('import') === '1' ? 'csv' : null);
  const [metric, setMetric] = useState<ScaleKey>('weightLb');
  const [days, setDays] = useState(90);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(0);
  const [date, setDate] = useState('');
  const filtered = date ? rows.filter(r => r.taken.startsWith(date)) : rows;
  const latest = rows[0], pageSize = 20;
  if (account !== data.account) return <p>Reload Scale to check the signed-in account.</p>;
  return <>
    <Heading label="Body composition" action={!mode && <div className="hos-row">
      <button className="hos-action" onClick={() => { setMode('csv'); setMessage(''); }}><Upload />Import CSV</button>
      <button className="hos-link" onClick={() => { setMode('manual'); setMessage(''); }}><Plus />Add reading</button>
    </div>}>Scale</Heading>
    {mode && <ScaleInput mode={mode} rows={rows} account={account} finish={msg => {
      setMode(null); setMessage(msg);
      if (msg) { setPage(0); setDate(''); router.refresh(); }
    }}/>}
    {message && <p role="status">{message}</p>}
    {!latest ? <p className="hos-pane">Import a scale CSV or add your first weigh-in.</p> : <>
      <section className="hos-pane hos-stack">
        <div className="hos-between"><h2>Latest weigh-in</h2><span>{stamp(latest.taken)}</span></div>
        <div className="sc-cards">{(['weightLb','bodyFatPct','muscleLb','waterPct'] as const).map(k =>
          <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
            <span>{scaleFields[k].label}</span><strong>{amount(latest[k], k)}</strong>
          </button>)}</div>
        <div className="hos-between">
          <label className="sc-select">Trend<select value={metric} onChange={e => setMetric(e.target.value as ScaleKey)}>
            {keys.map(k => <option key={k} value={k}>{scaleFields[k].label}</option>)}
          </select></label>
          <div className="hos-tags">{[30,90,365,0].map(n => <button key={n} aria-pressed={days === n}
            onClick={() => setDays(n)}>{n === 0 ? 'All' : n === 365 ? '1Y' : n + 'D'}</button>)}</div>
        </div>
        <Plot rows={rows} metric={metric} days={days} key={metric + '-' + days + latest.fingerprint} />
        <p className="hos-note">Ranges end on the latest weigh-in. Body composition values are scale estimates.
          A dash means the scale supplied no value. Scale pulse is tracked separately from resting heart rate.</p>
        <Link className="hos-link" href={'/trends?metric=weightLb&day=' + latest.taken.slice(0,10)}>View daily weight in Trends</Link>
      </section>
      <section className="hos-pane hos-stack sc-history">
        <div className="hos-between"><h2>Weigh-ins · {fmt(rows.length)}</h2>
          <div className="hos-row"><input type="date" aria-label="Filter weigh-ins by date" max={data.today} value={date}
            onChange={e => { setDate(e.target.value); setPage(0); }} />
            {date && <button className="hos-link" onClick={() => { setDate(''); setPage(0); }}>All dates</button>}</div></div>
        {!filtered.length && <p>No weigh-ins for this day.</p>}
        {filtered.slice(page * pageSize, (page + 1) * pageSize).map(row =>
          <details key={row.fingerprint}>
            <summary>{stamp(row.taken)} · <b>{amount(row.weightLb,'weightLb')}</b> · {row.source === 'csv' ? 'CSV' : 'Manual'}</summary>
            <Details row={row}/>
          </details>)}
        {filtered.length > pageSize && <div className="hos-between">
          <button className="hos-link" disabled={!page} onClick={() => setPage(page - 1)}>Newer</button>
          <span>{page + 1} / {Math.ceil(filtered.length / pageSize)}</span>
          <button className="hos-link" disabled={(page+1)*pageSize >= filtered.length} onClick={() => setPage(page + 1)}>Older</button>
        </div>}
      </section>
    </>}
  </>;
}
