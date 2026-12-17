'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Papa from 'papaparse';
import { ChevronLeft, ChevronRight, FileUp, Plus } from 'lucide-react';
import { Heading, useHealth } from './AppFrame';
import { ChartCard } from './ChartCard';
import { clockLabel, dailyPressure, hasPressure, pressureCSV, pressureError, sharesVitalDate, type PressureInput, type PressureVital } from '@/lib/blood-pressure';
import { formatDate, number, offset } from '@/lib/health';

type Mode = 'add' | 'import' | PressureVital | null;
const ranges = [7, 30, 90, 365, 0];
const pageSize = 20;

async function submit(action: 'add' | 'edit' | 'preview' | 'import', rows: PressureInput[], id?: string) {
  const response = await fetch('/api/blood-pressure', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, rows, id })
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Unable to confirm. Refresh the log or choose a smaller CSV.');
  const result = await response.json();
  if (!response.ok) throw Error(result.error ?? 'Could not save the readings.');
  return result as { pending: number; saved: number; skipped: number };
}

function PressureForm({ mode, close }: { mode: NonNullable<Mode>; close: (status: string) => void }) {
  const { data } = useHealth();
  const editing = typeof mode === 'object' ? mode : null;
  const shared = !!editing && sharesVitalDate(editing);
  const [preview, setPreview] = useState<{ rows: PressureInput[]; pending: number; skipped: number }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function review(file?: File) {
    setPreview(undefined); setError('');
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 1500000) throw Error('Use a CSV up to 1.5 MB.');
      const parsed = Papa.parse<string[]>(await file.text(), { delimiter: ',', skipEmptyLines: 'greedy' });
      if (parsed.errors.length) throw Error('Check the CSV formatting. ' + parsed.errors[0].message);
      const rows = pressureCSV(parsed.data, data.today);
      const { pending, skipped } = await submit('preview', rows);
      setPreview({ rows, pending, skipped });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read the CSV.'); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      if (mode === 'import') {
        if (!preview?.pending) return;
        const result = await submit('import', preview.rows);
        close('Imported ' + result.saved + ' readings · ' + result.skipped + ' duplicates skipped.');
      } else {
        const row = { date: String(form.get('date')), time: String(form.get('time')), sys: Number(form.get('sys')),
          dia: Number(form.get('dia')), pulse: form.get('pulse') ? Number(form.get('pulse')) : null,
          notes: String(form.get('notes') ?? '') };
        const problem = pressureError(row, data.today);
        if (problem) throw Error(problem);
        await submit(editing ? 'edit' : 'add', [row], editing?.id);
        close(editing ? 'Reading updated.' : 'Reading saved.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Refresh the log before trying again.'); }
    finally { setBusy(false); }
  }
  const dates = preview?.rows.map(r => r.date).sort();
  return <form method="post" onSubmit={save} className="hos-pane hos-form">
    <div className="hos-between">
      <h2>{mode === 'import' ? 'Import monitor CSV' : editing ? 'Edit reading' : 'Add a reading'}</h2>
      <button type="button" className="hos-link" disabled={busy} onClick={() => close('')}>Cancel</button>
    </div>
    {mode === 'import' ? <>
      <p>Choose the original monitor export with Date, Time, SYS(mmHg), DIA(mmHg), Pulse(Beats/Min) and Note.
        Pulse and notes are optional. Keep the local times shown on your monitor.</p>
      <label>Blood pressure CSV<input type="file" accept=".csv,text/csv" disabled={busy}
        onChange={e => void review(e.target.files?.[0])} /></label>
      <p className="hos-note">Preview checks the readings against your account. Matching date, time, pressures and pulse count as one reading.
        Reimporting a file keeps your saved corrections and notes.</p>
      {preview && dates && <>
        <h3>{preview.pending} new · {preview.skipped} already present or repeated</h3>
        <p>{formatDate(dates[0], true)} – {formatDate(dates[dates.length - 1], true)} · {new Set(dates).size} days</p>
        <div className="hos-table bp-preview"><table>
          <thead><tr><th>Date</th><th>Time</th><th>BP (mmHg)</th><th>Pulse (bpm)</th></tr></thead>
          <tbody>{preview.rows.slice(0, 5).map((row, i) => <tr key={i}>
            <td>{row.date}</td><td>{clockLabel(row.time)}</td><td>{row.sys}/{row.dia}</td><td>{row.pulse ?? '—'}</td>
          </tr>)}</tbody></table></div>
        <small>First {Math.min(5, preview.rows.length)} of {preview.rows.length} rows. Nothing has been saved yet.</small>
      </>}
    </> : <>
      {shared && <p className="hos-note">This entry includes other vitals. The date stays fixed and notes apply to the whole entry.</p>}
      <div className="bp-fields">
        <label>Date<input required type="date" name="date" max={data.today} min="1900-01-01" readOnly={shared}
          defaultValue={editing?.measuredAt ?? data.today} /></label>
        <label>Local time<input required type="time" name="time" defaultValue={editing?.bpTime} /></label>
        <label>Systolic (mmHg)<input type="number" name="sys" required min={1} max={999} inputMode="numeric" defaultValue={editing?.systolicBp} /></label>
        <label>Diastolic (mmHg)<input type="number" name="dia" required min={1} max={999} inputMode="numeric" defaultValue={editing?.diastolicBp} /></label>
      </div>
      <label>Cuff pulse (bpm, optional)<input type="number" name="pulse" min={1} max={999} inputMode="numeric" defaultValue={editing?.cuffPulseBpm} /></label>
      <label>Notes (optional)<textarea name="notes" rows={2} maxLength={2000} defaultValue={editing?.dailyNotes} /></label>
      <p className="hos-note">Cuff pulse is stored separately from resting heart rate.</p>
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="hos-action" disabled={busy || (mode === 'import' && !preview?.pending)}>
      {busy ? 'Working…' : mode === 'import' ? 'Import new readings' : editing ? 'Save changes' : 'Save reading'}
    </button>
  </form>;
}

export function BloodPressure() {
  const { data } = useHealth();
  const router = useRouter();
  const params = useSearchParams();
  const writable = data.source === 'database';
  const [mode, setMode] = useState<Mode>(params.has('import') ? 'import' : params.has('add') ? 'add' : null);
  const [period, setPeriod] = useState(90);
  const [through, setThrough] = useState('');
  const [selected, setSelected] = useState('');
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const entries = data.vitals.filter(hasPressure).sort((a, b) =>
    b.measuredAt.localeCompare(a.measuredAt) || (b.bpTime ?? '').localeCompare(a.bpTime ?? ''));
  const days = dailyPressure(entries);
  const latest = days.at(-1);
  const end = through || latest?.date || data.today;
  const span = period || Math.max(2, 1 + Math.round((Date.parse(end) - Date.parse(days[0]?.date ?? end)) / 86400000));
  const start = offset(end, 1 - span);
  const inView = days.filter(day => day.date >= start && day.date <= end);
  const average = (key: 'systolicBp' | 'diastolicBp') => number(inView.reduce((sum, row) => sum + row[key], 0) / inView.length);
  const history = selected ? entries.filter(r => r.measuredAt === selected) : entries;
  const pages = Math.max(1, Math.ceil(history.length / pageSize));
  const current = Math.min(page, pages - 1);

  function open(value: Mode) {
    setMode(value); setNotice('');
    window.scrollTo({ top: 0 });
  }
  function close(message: string) {
    setMode(null); setNotice(message);
    if (params.has('add') || params.has('import')) router.replace('/blood-pressure');
    if (message) {
      setSelected(''); setThrough(''); setPage(0);
      router.refresh();
    }
  }
  return <>
    <Heading label="Vitals" action={writable && !mode && <div className="hos-row bp-actions">
      <button className="hos-link" onClick={() => open('import')}><FileUp />Import CSV</button>
      <button className="hos-action" onClick={() => open('add')}><Plus />Add reading</button>
    </div>}>Blood pressure</Heading>
    {writable && mode && <PressureForm mode={mode} close={close} />}
    {notice && <p role="status" className="journal-message">{notice}</p>}
    {!latest ? <p className="hos-pane">Add a reading or import a monitor CSV to start your history.</p> : <>
      <div className="bp-summary">
        <article className="hos-pane"><div className="hos-overline">Latest day</div>
          <h2>{number(latest.systolicBp)} / {number(latest.diastolicBp)} <small>mmHg</small></h2>
          <p className="hos-note">{formatDate(latest.date, true)} · {latest.count} {latest.count === 1 ? 'reading' : 'readings averaged'}</p></article>
        <article className="hos-pane"><div className="hos-overline">Period average</div>
          <h2>{inView.length ? average('systolicBp') + ' / ' + average('diastolicBp') : '—'} <small>mmHg</small></h2>
          <p className="hos-note">{inView.length} measured {inView.length === 1 ? 'day' : 'days'} · each day counts once</p></article>
        <article className="hos-pane"><div className="hos-overline">Full history</div>
          <h2>{entries.length} <small>readings on {days.length} days</small></h2>
          <p className="hos-note">Since {formatDate(days[0].date, true)}</p></article>
      </div>
      <div className="hos-between">
        <div className="hos-ranges" role="group" aria-label="Blood pressure date range">
          {ranges.map(n => <button key={n} aria-pressed={period === n} onClick={() => {
            setPeriod(n); setSelected(''); setPage(0); if (!n) setThrough('');
          }}>{n === 365 ? '1Y' : n ? n + 'D' : 'All'}</button>)}
        </div>
        <label className="hos-row">Through<input type="date" value={end} min={days[0].date} max={data.today}
          onChange={e => {
            if (!e.target.value || !e.target.validity.valid) return;
            setThrough(e.target.value); setSelected(''); setPage(0);
          }} /></label>
      </div>
      <ChartCard title="Daily averages" keys={['systolicBp', 'diastolicBp']} rows={days} pressureDays={span}
        end={end} selected={selected || end} onSelect={date => { setSelected(date); setPage(0); }} />
      <p className="hos-note">Lines connect measured days. Select a date on the chart to see the individual readings below.</p>
      <section className="hos-pane hos-stack">
        <div className="hos-between">
          <h2>{selected ? formatDate(selected, true) : 'All readings'} · {history.length}</h2>
          {selected ? <button className="hos-link" onClick={() => { setSelected(''); setPage(0); }}>Show all readings</button> :
            <Link className="hos-link" href="/vitals">All vitals</Link>}
        </div>
        {!history.length && <p>No readings recorded on this date.</p>}
        <div>{history.slice(current * pageSize, (current + 1) * pageSize).map(v => <div className="bp-row" key={v.id}>
          <div><b>{formatDate(v.measuredAt, true)}</b><small>{clockLabel(v.bpTime) || 'Time unknown'} · {v.bpImported ? 'CSV' : 'Manual'}</small></div>
          <div><b>{v.systolicBp}/{v.diastolicBp} mmHg</b><small>{v.cuffPulseBpm == null ? 'No cuff pulse' : v.cuffPulseBpm + ' bpm'}</small></div>
          {writable && <button className="hos-link" disabled={!!mode} aria-label={'Edit ' + v.measuredAt + ' ' + clockLabel(v.bpTime) +
            ' ' + v.systolicBp + '/' + v.diastolicBp} onClick={() => open(v)}>Edit</button>}
          {v.dailyNotes && <p>{v.dailyNotes}</p>}
        </div>)}</div>
        {pages > 1 && <div className="hos-between">
          <button className="hos-link" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft />Newer</button>
          <span>{current + 1} of {pages}</span>
          <button className="hos-link" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Older<ChevronRight /></button>
        </div>}
      </section>
    </>}
  </>;
}
