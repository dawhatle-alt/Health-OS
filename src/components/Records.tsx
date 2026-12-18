'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Printer } from 'lucide-react';
import { clockLabel } from '@/lib/blood-pressure';
import { useColorMode } from '@/app/providers';
import { deterministicInsights } from '@/lib/insights';
import { formatDate, latest, markers, measures, number, offset, windowStats, type Measure } from '@/lib/health';
import { Heading, useHealth } from './AppFrame';
import { Nutrition } from './Nutrition';
import { OuraConnectionCard } from './OuraConnectionCard';

export function Insights() {
  const { data } = useHealth();
  const insights = deterministicInsights(data.metrics);
  return <>
    <Heading label="Weekly comparisons">What changed</Heading>
    <p className="hos-note">The latest recorded value for each measure compared with the same weekday seven days earlier.</p>
    {!insights.length && <p className="hos-pane">No pairs of readings seven days apart yet.</p>}
    <div className="hos-lower">{insights.map(i => <article className="hos-pane" key={i.id}>
      <h2>{i.title}</h2><p>{i.summary}</p>
      <Link className="hos-link" href={i.sources[0].href}>Show me <ArrowRight /></Link>
    </article>)}</div>
  </>;
}

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  window.addEventListener('health-goals', refresh);
  return () => {
    window.removeEventListener('storage', refresh);
    window.removeEventListener('health-goals', refresh);
  };
}

type Targets = { weight?: number; sleep?: number; sessions?: number };
function readTargets(raw: string): Targets {
  try {
    const saved = JSON.parse(raw);
    return Object.fromEntries(['weight', 'sleep', 'sessions'].filter(k =>
      Number.isFinite(saved[k]) && saved[k] > 0).map(k => [k, saved[k]]));
  } catch { return {}; }
}

export function Goals() {
  const { data } = useHealth();
  const key = 'health-os:goals:' + data.account;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
  }, () => '');
  const goals = readTargets(raw);
  const [status, setStatus] = useState('');
  const weight = latest(data.metrics, 'weightLb');
  const baseline = data.metrics.find(r => r.weightLb != null)?.weightLb;
  const start = offset(data.today, -6);
  const sleep = windowStats(data.metrics, 'sleepHours', start, data.today);
  const sessions = data.workouts.filter(w => w.workoutAt >= start && w.workoutAt <= data.today).length;
  const targets = [
    { title: 'Weight', actual: weight?.value, unit: 'lb', goal: goals.weight, base: baseline,
      detail: weight ? formatDate(weight.date, true) + ' · starting weight ' + baseline + ' lb' : 'No weight recorded' },
    { title: 'Average sleep', actual: sleep.mean, unit: 'h', goal: goals.sleep, base: 0,
      detail: sleep.count + ' of the last 7 nights recorded' },
    { title: 'Weekly exercise', actual: sessions, unit: 'sessions', goal: goals.sessions, base: 0,
      detail: formatDate(start) + ' – ' + formatDate(data.today) }
  ];
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== '')
      .map(([k, v]) => [k, Number(v)]));
    try {
      if (Object.keys(values).length) localStorage.setItem(key, JSON.stringify(values));
      else localStorage.removeItem(key);
      window.dispatchEvent(new Event('health-goals'));
      setStatus('Targets updated on this device.');
    } catch { setStatus('This browser blocked storage. Changes were not saved.'); }
  }
  return <>
    <Heading label="Your targets">My progress</Heading>
    <Nutrition day={data.today} />
    <div className="hos-vitals">{targets.map(({ title, actual, unit, goal, base, detail }) => {
      const fraction = actual != null && goal && base != null ?
        (goal === base ? Number(actual === goal) : (actual - base) / (goal - base)) : null;
      return <article className="hos-pane" key={title}>
        <h3>{title}</h3><h2>{actual == null ? '—' : number(actual)}{goal ? ' / ' + goal : ''} {unit}</h2>
        {fraction != null && <progress max={1} value={Math.max(0, Math.min(1, fraction))} aria-label={title} />}
        <p className="hos-note">{detail}</p>
        {fraction != null && fraction >= 1 && <b>Target reached</b>}
      </article>;
    })}</div>
    <form key={raw} className="hos-pane hos-form" onSubmit={save}>
      <h2>Weight, sleep and exercise goals</h2>
      <p className="hos-note">Targets are stored in this browser for this account. Leave a field blank to remove its target.</p>
      <label>Weight (lb)<input name="weight" type="number" min=".1" step=".1" defaultValue={goals.weight} /></label>
      <label>Nightly sleep (hours)<input name="sleep" type="number" min=".1" max="24" step=".1" defaultValue={goals.sleep} /></label>
      <label>Workouts per week<input name="sessions" type="number" min="1" step="1" defaultValue={goals.sessions} /></label>
      <button className="hos-action">Save on this device</button><p role="status">{status}</p>
    </form>
  </>;
}

export function Visit() {
  const { data, name } = useHealth();
  const [notes, setNotes] = useState('');
  const insights = deterministicInsights(data.metrics);
  const results = [...markers(data.panels).values()].map(a => a[a.length - 1]);
  return <>
    <Heading label={(data.source === 'demo' ? 'Demo data · ' : '') + formatDate(data.today, true)}
      action={<button className="hos-action" onClick={() => window.print()}><Printer /> Print or save PDF</button>}>
      Visit summary{data.source === 'database' && name && ' · ' + name}
    </Heading>
    <article className="hos-pane hos-stack">
      <h2>Latest readings</h2>
      {data.metrics.length === 0 && <p>No readings recorded.</p>}
      {(Object.keys(measures) as Measure[]).map(k => {
        const point = latest(data.metrics, k);
        const detail = insights.find(i => i.id === 'week-' + k);
        return point && <p key={k}><b>{measures[k][0]}</b> · {detail?.summary ??
          formatDate(point.date, true) + ' · ' + point.value + ' ' + measures[k][1]}</p>;
      })}
    </article>
    <div className="hos-lower">{(['medications', 'supplements'] as const).map(kind => {
      const active = data[kind].filter(r => r.startDate <= data.today && (!r.endDate || r.endDate >= data.today));
      return <article className="hos-pane" key={kind}>
        <h2>Current {kind}</h2>{active.length === 0 && <p>None recorded.</p>}
        {active.map(r => <p key={r.id}>{r.name} · {r.dosage} · {r.frequency}</p>)}
      </article>;
    })}</div>
    <div className="hos-pane hos-stack"><h2>Latest labs by marker</h2>
      {!results.length && <p>No results recorded.</p>}
      {results.map(r => <p key={r.id}><b>{r.testName}</b> · {r.value} {r.unit} · {r.date}
        {r.referenceRange && ' · Reference ' + r.referenceRange}{r.status && ' · ' + r.status}</p>)}
    </div>
    <section className="hos-pane hos-stack">
      <h2>Questions for my clinician</h2>
      <p>Which changes are worth following up on? When should we repeat any tests?</p>
      <label className="hos-question hos-noprint">My questions (included in print only, never saved)
        <textarea rows={4} value={notes} onChange={e => setNotes(e.target.value)} />
      </label>
      <p className="hos-printonly">{notes}</p>
    </section>
  </>;
}

const headings = {
  oura: 'Oura', vitals: 'Vitals', workouts: 'Workouts', documents: 'Documents',
  medications: 'Medications', supplements: 'Supplements'
};
export function Records() {
  const { data } = useHealth();
  const page = usePathname().slice(1) as keyof typeof headings;
  const type = ({ oura: '', vitals: 'vital', workouts: 'workout', documents: 'document',
    medications: 'medication', supplements: 'supplement' })[page];
  const rows = page === 'oura' ? data.metrics.filter(r =>
    r.readinessScore != null || r.sleepScore != null || r.activityScore != null || r.hrvMs != null ||
    r.stressScore != null || r.respiratoryRate != null || r.temperatureDeviation != null || r.restingHeartRateBpm != null || r.sleepHours != null) : [];
  const sessions = data.workouts;
  const kind = page === 'medications' || page === 'supplements' ? page : null;
  return <>
    <Heading label="My records" action={data.source === 'database' &&
      <Link className="hos-action" href={type ? '/add?type=' + type : '/imports'}>{type ? 'Add ' + type : 'Import data'}</Link>}>
      {headings[page]}
    </Heading>
    {page === 'oura' && <>
      {data.source === 'database' && <OuraConnectionCard />}
      <div className="hos-pane"><h2>{rows.length} days with readings</h2>
        <p className="hos-note">{rows.length ? 'Latest reading · ' + formatDate(rows.at(-1)!.date, true) : 'No readings yet.'} · Daily summaries include manual measurements</p>
        <Link className="hos-link" href="/trends">Explore trends <ArrowRight /></Link>
      </div>
      <div className="hos-pane hos-table"><table>
        <thead><tr>{['Date', 'Sleep score', 'Readiness', 'HRV (ms)', 'Resting HR (bpm)', 'Activity', 'Temp change (°)', 'Breaths/min', 'Sleep (h)', 'Stress'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{[...rows].reverse().map(r => <tr key={r.date}>
          <td>{r.date}</td><td>{r.sleepScore ?? '—'}</td><td>{r.readinessScore ?? '—'}</td>
          <td>{r.hrvMs ?? '—'}</td><td>{r.restingHeartRateBpm ?? '—'}</td><td>{r.activityScore ?? '—'}</td>
          <td>{r.temperatureDeviation ?? '—'}</td><td>{r.respiratoryRate ?? '—'}</td><td>{r.sleepHours ?? '—'}</td><td>{r.stressScore ?? '—'}</td>
        </tr>)}</tbody>
      </table></div>
    </>}
    {page === 'vitals' && <>
      {data.source === 'database' && <Link className="hos-link" href="/scale">Scale history and body composition <ArrowRight /></Link>}
      <div className="hos-tags"><Link href="/trends?metric=weightLb">Weight trend</Link>
        <Link href="/blood-pressure">Blood pressure log &amp; trends</Link></div>
      {!data.vitals.length && <p>No manual measurements recorded.</p>}
      <div className="hos-vitals">{[...data.vitals].reverse().map(v => <article className="hos-pane" key={v.id}>
        <div className="hos-overline">{formatDate(v.measuredAt, true)} {clockLabel(v.bpTime)}</div>
        <h2>{[v.weightLb != null && v.weightLb + ' lb', v.systolicBp != null && v.systolicBp + '/' + (v.diastolicBp ?? '—') + ' mmHg',
          v.sleepHours != null && v.sleepHours + ' h sleep'].filter(Boolean).join(' · ')}</h2>
        <p className="hos-note">{[v.bodyFatPct != null && v.bodyFatPct + '% body fat', v.waistIn != null && v.waistIn + ' in waist',
          v.cuffPulseBpm != null && 'Cuff pulse ' + v.cuffPulseBpm + ' bpm',
          v.restingHeartRateBpm != null && v.restingHeartRateBpm + ' bpm', v.dailyNotes].filter(Boolean).join(' · ')}</p>
      </article>)}</div>
    </>}
    {page === 'workouts' && <>
      <article className="hos-pane"><h2>Last seven days</h2><div className="hos-strip">
        {Array.from({ length: 7 }, (_, i) => {
          const date = offset(data.today, i - 6);
          const minutes = sessions.filter(s => s.workoutAt === date).reduce((sum, s) => sum + s.durationMin, 0);
          return <span key={date} className={minutes ? 'done' : ''}>{formatDate(date)}<br />{minutes ? minutes + 'm' : '—'}</span>;
        })}
      </div></article>
      <div className="hos-vitals">{sessions.map(w => <article className="hos-pane" key={w.id}>
        <div className="hos-overline">{formatDate(w.workoutAt, true)}</div>
        <h2>{w.type} · {w.durationMin} min</h2><p className="hos-note">{w.intensity}
          {w.calories != null && ' · ' + w.calories + ' kcal'}{w.recoveryScore != null && ' · Recovery ' + w.recoveryScore}</p>
        <p className="hos-note">{w.notes}</p>
        {w.photoId && <p><a className="hos-link" href={'/api/documents/' + encodeURIComponent(w.photoId)} target="_blank" rel="noreferrer">View workout photo</a></p>}
        <Link className="hos-link" href={'/trends?day=' + w.workoutAt}>View readiness <ArrowRight /></Link>
      </article>)}</div>
    </>}
    {kind && <>
      {!data[kind].length && <p>No {kind} recorded.</p>}
      <div className="hos-vitals">{data[kind].map(item => <article key={item.id} className="hos-pane">
        <div className="hos-overline">{item.startDate} · {item.endDate ?? 'Ongoing'}</div>
        <h2>{item.name}</h2><h3>{item.dosage} · {item.frequency}</h3>
        <p className="hos-note">{item.purpose}</p><p>{item.notes}</p>
        {item.sideEffects && <p>Side effects · {item.sideEffects}</p>}
        <Link className="hos-link" href={'/trends?day=' + item.startDate}>View start date <ArrowRight /></Link>
      </article>)}</div>
    </>}
    {page === 'documents' && <>
      <p className="hos-note">Private files · PDF reports and photos are available from your signed-in account.</p>
      {!data.documents.length && <p>No documents recorded.</p>}
      {data.documents.map(d => <article className="hos-pane" key={d.id} id={d.id}>
        <div className="hos-overline">{d.category} · {d.uploadedAt}</div>
        <h2>{d.title}</h2><p>{d.fileName} · {(d.sizeBytes / 1048576).toFixed(2)} MB</p><p>{d.notes}</p>
        {d.downloadable && <a className="hos-link" href={'/api/documents/' + encodeURIComponent(d.id)} target="_blank" rel="noreferrer">
          {d.mimeType === 'image/jpeg' ? 'View photo' : 'Download PDF'}</a>}
      </article>)}
    </>}
  </>;
}

export function Settings() {
  const { data } = useHealth();
  const { mode, toggleMode } = useColorMode();
  return <>
    <Heading label="Preferences">Settings</Heading>
    <div className="hos-pane hos-stack">
      <div className="hos-between"><h2>Appearance</h2>
        <button className="hos-action" onClick={toggleMode}>Use {mode === 'light' ? 'dark' : 'light'} mode</button>
      </div>
      <h3>Data source</h3>
      <p>{data.source === 'demo' ? 'Demo data · No database connected. Records are read-only.' :
        'Private account · Manual entries, Oura file imports and optional Oura sync.'}</p>
      <p>Lab pins last while you navigate. Nutrition goals sync across devices. Your other targets and theme are stored on this device.</p>
      <Link href="/imports" className="hos-link">Import history <ArrowRight /></Link>
      <Link href="/ask" className="hos-link">Ask Health OS · OpenAI settings <ArrowRight /></Link>
      <Link href="/vault" className="hos-link">Export Obsidian vault <ArrowRight /></Link>
      <h3>Privacy and terms</h3>
      <div className="flex flex-wrap gap-x-5">
        <Link href="/privacy" className="hos-link">Privacy Policy <ArrowRight /></Link>
        <Link href="/terms" className="hos-link">Terms of Service <ArrowRight /></Link>
      </div>
    </div>
  </>;
}
