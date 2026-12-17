'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, FileUp, Plus, X } from 'lucide-react';
import Papa from 'papaparse';
import { useHealth } from './AppFrame';

const blank = () => ({ testName: '', value: '', unit: '', referenceText: '', status: '' });
type Marker = ReturnType<typeof blank>;
const flags = ['high', 'low', 'in range', 'watch', 'flagged'];
const keys: (keyof Marker)[] = ['testName', 'value', 'unit', 'referenceText', 'status'];

function PanelFields({ rows, update }: { rows: Marker[]; update: (rows: Marker[]) => void }) {
  const [error, setError] = useState('');
  async function csv(file: File) {
    setError('');
    if (file.size > 400000) return setError('Choose a smaller panel CSV.');
    try {
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true, skipEmptyLines: 'greedy', transformHeader: s => s.trim(), transform: s => s.trim()
      });
      const items = parsed.data.map(row => ({ testName: row.testName, value: row.value, unit: row.unit,
        referenceText: row.referenceText ?? '', status: row.status?.toLowerCase() ?? '' }));
      if (parsed.errors.length || items.length < 1 || items.length > 120 || items.some(r => !r.testName ||
        !r.unit || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(r.value) || (r.status && !flags.includes(r.status)) ||
        keys.some(k => r[k].length > 160))) return setError('Check the column names, numbers, units and flags. Use 1–120 results.');
      if (rows.some(r => Object.values(r).some(Boolean)) && !confirm('Replace these unsaved results with the CSV?')) return;
      update(items);
    } catch { setError('Could not read that CSV.'); }
  }
  return <>
    <div className="journal-fields"><label>Panel name<input name="panelName" maxLength={160} required /></label>
      <label>Provider (optional)<input name="provider" maxLength={160} /></label></div>
    <details className="journal-details"><summary><FileUp />Fill from CSV</summary>
      <p>One panel, up to 120 numeric results. Use the following headers. Reference ranges and flags are optional.</p>
      <code>testName,value,unit,referenceText,status</code>
      <p className="hos-note">Flags may be high, low, in range, watch or flagged. Review every row before saving.</p>
      <input aria-label="Lab CSV" type="file" accept=".csv,text/csv" onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (file) void csv(file);
      }} />
      {error && <p role="alert">{error}</p>}
    </details>
    <p className="hos-note">For trend comparisons, match the marker name and unit on previous panels. Use “ratio” for unitless ratios.</p>
    {rows.map((row, i) => {
      function change(k: keyof Marker, value: string) {
        update(rows.map((r, j) => i === j ? { ...r, [k]: value } : r));
      }
      return <section className="journal-result" key={i}>
        <div className="hos-between"><h3>Result {i + 1}</h3>
          {rows.length > 1 && <button type="button" className="hos-link" onClick={() => update(rows.filter((_, j) => j !== i))}>Remove</button>}</div>
        <label>Marker<input required value={row.testName} maxLength={160} onChange={e => change('testName', e.target.value)} /></label>
        <div className="journal-fields">
          <label>Result<input type="number" step="any" inputMode="decimal" required value={row.value} onChange={e => change('value', e.target.value)} /></label>
          <label>Unit<input required value={row.unit} maxLength={160} onChange={e => change('unit', e.target.value)} /></label>
          <label>Reference range<input maxLength={160} value={row.referenceText} onChange={e => change('referenceText', e.target.value)} /></label>
          <label>Reported flag<select value={row.status} onChange={e => change('status', e.target.value)}>
            <option value="">None supplied</option>{flags.map(f => <option key={f}>{f}</option>)}</select></label>
        </div>
      </section>;
    })}
    {rows.length < 120 && <button type="button" className="hos-link" onClick={() => update([...rows, blank()])}><Plus />Another marker</button>}
  </>;
}

// Re-encode on the device so camera metadata is discarded and the upload fits a single request.
async function prepare(file: File) {
  if (file.type === 'application/pdf') {
    if (file.size > 3000000) throw Error('Choose a PDF up to 3 MB.');
    return { file, preview: '' };
  }
  if (file.size > 30000000 || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))
    throw Error('Use a camera photo, JPEG, PNG or screenshot up to 30 MB.');
  const bitmap = new window.Image();
  const url = URL.createObjectURL(file);
  try {
    bitmap.src = url;
    await bitmap.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1920 / Math.max(bitmap.naturalWidth, bitmap.naturalHeight));
    canvas.width = Math.max(1, Math.round(bitmap.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(bitmap.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    if (!jpeg || jpeg.size > 3000000) throw Error();
    const preview = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(jpeg);
    });
    return { file: new File([jpeg], 'photo.jpg', { type: 'image/jpeg' }), preview };
  } catch { throw Error('Could not open this image. Try a screenshot or a smaller JPEG.'); }
  finally { URL.revokeObjectURL(url); }
}

type Kind = 'lab' | 'workout' | 'document';
const destinations = { workout: '/workouts', lab: '/labs', document: '/documents' };
const emptyWorkout = { name: '', durationMin: '', intensity: '', calories: '' };

export function Capture({ type }: { type: Kind }) {
  const { data } = useHealth();
  const router = useRouter();
  const [rows, setRows] = useState([blank()]);
  const [photo, setPhoto] = useState<Awaited<ReturnType<typeof prepare>>>();
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [workout, setWorkout] = useState(emptyWorkout);
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [saved, setSaved] = useState(false);
  const isWorkout = type === 'workout';
  const ai = data.ai === 'personal' || data.ai === 'server';
  async function choose(file?: File) {
    if (!file || busy) return;
    setConsent(false); setPhoto(undefined); setBusy('Preparing file…'); setMessage('');
    try { setPhoto(await prepare(file)); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to prepare that file.'); }
    finally { setBusy(''); }
  }
  async function transcribe() {
    if (!photo || !consent || busy) return;
    if ((Object.values(workout).some(Boolean) || notes) && !confirm('Replace the current workout fields and notes with a photo draft?')) return;
    setBusy('Reading photo…'); setMessage(''); setConsent(false);
    try {
      const body = new FormData();
      body.set('file', photo.file);
      body.set('reviewed', 'yes');
      const response = await fetch('/api/assistant', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok) return setMessage(result.error);
      const w = result.workout;
      if (!Object.values(w).some(Boolean)) return setMessage('No workout details found. Fill in the fields below.');
      setWorkout({ name: w.name ?? '', intensity: w.intensity ?? '', durationMin: String(w.durationMin ?? ''), calories: String(w.calories ?? '') });
      setNotes(w.notes);
      setMessage('AI draft only. Verify every detail and complete any missing fields before saving.');
    } catch { setMessage('Could not read the photo. You can still enter your workout manually.'); }
    finally { setBusy(''); }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || saved) return;
    if (type === 'document' && !photo) return setMessage('Choose a file to save.');
    const fields = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== ''));
    const record = { ...fields, type: type === 'lab' ? 'panel' : type,
      results: type === 'lab' ? rows.map(r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== ''))) : undefined };
    const body = new FormData();
    body.set('record', JSON.stringify(record));
    if (photo) body.set('file', photo.file);
    setBusy('Saving…'); setMessage('');
    try {
      const response = await fetch('/api/records', photo ? { method: 'POST', body } :
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(record) });
      const result = await response.json();
      if (!response.ok) {
        const issue = result.details?.[0];
        return setMessage(issue ? issue.path + ' · ' + issue.message : result.error ?? 'Unable to save.');
      }
      setSaved(true);
      router.refresh();
      router.push(destinations[type]);
    } catch { setMessage('Save not confirmed. Check your records before trying again.'); }
    finally { setBusy(''); }
  }
  if (saved) return <Link className="hos-link" href={destinations[type]}>Saved · View records</Link>;
  return <form className="hos-pane hos-form" method="post" onSubmit={save}>
    <fieldset className="journal-capture" disabled={!!busy}>
      {type !== 'document' && <label>Date<input type="date" name="date" defaultValue={data.today} max={data.today} required /></label>}
      {type === 'document' && <>
        <label>Title<input name="title" maxLength={160} required /></label>
        <label>Category<select name="category">{['OTHER', 'BLOODWORK', 'SCAN', 'DOCTOR_VISIT', 'MEDICATION', 'NUTRITION', 'OURA_EXPORT']
          .map(c => <option value={c} key={c}>{c.replaceAll('_', ' ')}</option>)}</select></label>
      </>}
      <div className="journal-result">
        <h3>{isWorkout ? 'Workout photo (optional)' : type === 'lab' ? 'Original report (optional)' : 'Photo or PDF'}</h3>
        <div className="journal-choose">
          <label><Camera />Take photo<input type="file" capture="environment" accept="image/*" onChange={e => {
            void choose(e.target.files?.[0]); e.target.value = '';
          }} /></label>
          <label><FileUp />Choose file<input type="file" accept={isWorkout ? 'image/*' : 'image/*,application/pdf'} onChange={e => {
            void choose(e.target.files?.[0]); e.target.value = '';
          }} /></label>
        </div>
        <p className="hos-note">{isWorkout ? 'Use a clear photo of your own workout summary. Crop out other people and names first.' :
          'Choose a photo or a PDF up to 3 MB. Enter lab values separately for trends.'}</p>
        {photo && <>
          {photo.preview && <Image className="journal-preview" unoptimized src={photo.preview} width={640} height={400} alt="Selected upload" />}
          <div className="hos-between"><span>{photo.file.name} · {Math.ceil(photo.file.size / 1000)} KB</span>
            <button type="button" className="hos-link" onClick={() => { setPhoto(undefined); setConsent(false); setMessage(''); }}><X />Remove</button></div>
          {isWorkout && (ai ? <>
            <label className="journal-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
              I reviewed this photo and want to share it with OpenAI for a draft. API charges may apply.</label>
            <button className="hos-link" type="button" disabled={!consent} onClick={transcribe}>Read photo with OpenAI</button>
          </> : <Link className="hos-link" href="/ask" target="_blank">Set up optional photo reading</Link>)}
        </>}
        {isWorkout && (busy || message) && <p className="journal-message" role="status">{busy || message}</p>}
      </div>
      {isWorkout && <>
        <label>Workout type<input name="name" placeholder="Strength training" value={workout.name} required maxLength={160}
          onChange={e => setWorkout({ ...workout, name: e.target.value })} /></label>
        <div className="journal-fields"><label>Minutes<input type="number" min="1" step="1" name="durationMin" inputMode="numeric"
          required value={workout.durationMin} onChange={e => setWorkout({ ...workout, durationMin: e.target.value })} /></label>
          <label>Calories (optional)<input type="number" min="1" step="1" name="calories" inputMode="numeric"
            value={workout.calories} onChange={e => setWorkout({ ...workout, calories: e.target.value })} /></label></div>
        <label>Intensity<select required name="intensity" value={workout.intensity} onChange={e => setWorkout({ ...workout, intensity: e.target.value })}>
          <option value="">Select intensity</option><option>Low</option><option>Moderate</option><option>High</option></select></label>
      </>}
      {type === 'lab' && <PanelFields rows={rows} update={setRows} />}
      <label>Notes (optional)<textarea name="notes" rows={4} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      <button className="hos-action">{type === 'lab' ? 'Save panel · ' + rows.length + (rows.length === 1 ? ' result' : ' results') : 'Save ' + type}</button>
    </fieldset>
    <p role="status" className="journal-message">{busy || message}</p>
  </form>;
}
