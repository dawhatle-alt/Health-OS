'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Papa from 'papaparse';
import { Heading, useHealth } from './AppFrame';

const types = {
  vital: 'Vital', workout: 'Workout', event: 'Timeline event', lab: 'Lab result',
  medication: 'Medication', supplement: 'Supplement'
};

function Field({ name, label, optional = false, type = 'text' }: {
  name: string; label: string; optional?: boolean; type?: 'number' | 'date' | 'text';
}) {
  return <label>{label}{optional && ' (optional)'}<input type={type} name={name} step={type === 'number' ? 'any' : undefined}
    required={!optional} maxLength={160} /></label>;
}

function useSubmit() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(path: string, values: unknown, fileName?: string) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/' + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json',
          ...(fileName ? { 'x-file-name': fileName.replace(/[^ -~]/g, '_').slice(0, 180) } : {}) },
        body: JSON.stringify(values)
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = result.details?.[0];
        setMessage(detail ? detail.path + ' · ' + detail.message : result.error ?? 'Unable to save.');
        return false;
      }
      setMessage(result.rowsProcessed ? result.rowsProcessed + ' days imported.' : 'Record saved.');
      router.refresh();
      return true;
    } catch {
      setMessage('Could not confirm the save. Check your records before trying again.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, submit };
}

export function AddRecord() {
  const { data } = useHealth();
  const params = useSearchParams();
  const [type, setType] = useState(Object.keys(types).find(t => t === params.get('type')) ?? 'vital');
  const { busy, message, setMessage, submit } = useSubmit();
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== ''));
    if (await submit('records', { ...values, type })) form.reset();
  }
  if (data.source === 'demo') return <p className="hos-pane">Demo mode is read-only. Connect a database to add personal records.</p>;
  return <>
    <Heading label="Manual entry" action={<Link className="hos-link" href="/imports">Import Oura data</Link>}>Add record</Heading>
    <div className="hos-tags">{Object.entries(types).map(([k, title]) =>
      <button key={k} disabled={busy} aria-pressed={type === k} onClick={() => { setMessage(''); setType(k); }}>{title}</button>)}</div>
    <form key={type} className="hos-pane hos-form" onSubmit={save}>
      <label>Date<input name="date" type="date" max={data.today} defaultValue={data.today} required /></label>
      {type === 'vital' && <div className="hos-lower">
        {Object.entries({ weightLb: 'Weight (lb)', sleepHours: 'Sleep (hours)', systolicBp: 'Systolic (mmHg)',
          diastolicBp: 'Diastolic (mmHg)', restingHeartRateBpm: 'Resting HR (bpm)', bodyFatPct: 'Body fat (%)',
          waistIn: 'Waist (in)' }).map(([k, label]) => <Field key={k} type="number" label={label} name={k} optional />)}
      </div>}
      {type === 'event' && <>
        <Field name="title" label="Event title" />
        <label>Category<select name="category"><option value="NOTE">Note</option><option value="DOCTOR_VISIT">Doctor visit</option>
          <option value="SYMPTOM">Symptom</option></select></label>
      </>}
      {type === 'workout' && <>
        <Field name="name" label="Workout type" /><Field name="durationMin" label="Minutes" type="number" />
        <label>Intensity<select name="intensity"><option>Low</option><option>Moderate</option><option>High</option></select></label>
        <Field name="calories" label="Calories" type="number" optional />
      </>}
      {type === 'lab' && <>
        <p className="hos-note">Each save creates a new panel with one result. Use the exact marker name and unit for comparisons.</p>
        <Field name="panelName" label="Panel name" /><Field name="provider" label="Provider" optional />
        <Field name="testName" label="Marker" /><Field name="value" label="Result" type="number" />
        <Field name="unit" label="Unit" /><Field name="referenceText" label="Lab reference range" optional />
        <label>Reported flag<select name="status"><option value="">None supplied</option>
          <option>high</option><option>low</option><option>in range</option><option>watch</option></select></label>
      </>}
      {(type === 'medication' || type === 'supplement') && <>
        <Field name="name" label="Name" /><Field name="dosage" label="Dose" /><Field name="frequency" label="Frequency" />
        <Field name="purpose" label="Purpose" optional /><Field name="end" type="date" label="End date" optional />
      </>}
      <label>Notes (optional)<textarea name="notes" maxLength={2000} rows={3} /></label>
      <button className="hos-action" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button>
      <p role="status">{message}</p>
      <Link className="hos-link" href="/timeline">View timeline</Link>
    </form>
  </>;
}

async function readFile(file: File) {
  if (file.size > 5000000) throw new Error('Choose a file smaller than 5 MB.');
  const text = (await file.text()).trim();
  if (!/\.csv$/i.test(file.name)) return JSON.parse(text);
  const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: 'greedy',
    transformHeader: h => h.trim(), transform: value => value.trim() });
  if (result.errors.length) throw new Error('CSV · ' + result.errors[0].message);
  return result.data.map(row => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== '')));
}

export function Imports() {
  const { data } = useHealth();
  const { busy, message, setMessage, submit } = useSubmit();
  const [file, setFile] = useState<File>();
  const [reading, setReading] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file || busy || reading) return;
    const form = e.currentTarget;
    setReading(true);
    try {
      const records = await readFile(file);
      if (await submit('oura/import', records, file.name)) {
        form.reset(); setFile(undefined);
      }
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'Invalid JSON.' : String(error));
    } finally {
      setReading(false);
    }
  }
  return <>
    <Heading label="Data sources">Import data</Heading>
    {data.source === 'demo' ? <p className="hos-pane">Demo mode is read-only. Connect a database to import your own readings.</p> :
      <form className="hos-pane hos-form" onSubmit={save}>
        <h2>Oura daily summaries</h2>
        <p>Choose CSV or JSON with a date (YYYY-MM-DD) and one or more of sleep_score, readiness_score,
          activity_score, hrv_ms, resting_heart_rate or sleep_hours. Reimporting a date updates the fields supplied.</p>
        <label>File<input type="file" required accept=".json,.csv" disabled={busy || reading}
          onChange={e => { setFile(e.target.files?.[0]); setMessage(''); }} /></label>
        <button className="hos-action" disabled={busy || reading || !file}>{busy ? 'Importing…' : 'Import readings'}</button>
        <p role="status">{message}</p>
      </form>}
    <section className="hos-pane"><h2>Import history</h2>
      {!data.imports.length && <p>No imports recorded.</p>}
      {data.imports.map(i => <div className="hos-labrow" key={i.id}>
        <b>{i.fileName || i.importType}</b><span>{i.status}</span>
        <small>{i.completedAt} · {i.importType}</small><small>{i.rowsProcessed} rows</small>
      </div>)}
    </section>
  </>;
}
