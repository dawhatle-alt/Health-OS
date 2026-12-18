'use client';

import { useState, type FormEvent } from 'react';
import { Check, FileText, LockKeyhole, Plus, ShieldCheck } from 'lucide-react';
import { groups, parseReview, validateReport, flag, type Finding, type GeneticData } from '@/lib/genetics';
import { useHealth } from './AppFrame';

export function GeneticReview({ cancel, saved }: { cancel: () => void; saved: (id: string) => void }) {
  const { data } = useHealth();
  const [draft, setDraft] = useState<GeneticData>();
  const [selected, setSelected] = useState<number[]>([]);
  const [manual, setManual] = useState(false);
  const [preview, setPreview] = useState(false);
  const [pdf, setPdf] = useState<File>();
  const [attach, setAttach] = useState(false);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const chosen = draft?.findings.filter((_, i) => selected.includes(i)) ?? [];
  function toggle(indices: number[], on: boolean) {
    setSelected(current => on ? [...new Set([...current, ...indices])] : current.filter(i => !indices.includes(i)));
  }
  async function open(file: File) {
    setMessage('');
    setBusy(true);
    try {
      if (file.size > 300000) throw Error('Choose a review file under 300 KB.');
      setDraft(parseReview(await file.text()));
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not read this file.'); }
    finally { setBusy(false); }
  }
  function manualEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const row = { group: form.get('group'), name: form.get('name'), result: form.get('result'), page: Number(form.get('page')) };
    try {
      const report = validateReport({ source: form.get('source'), dateKind: form.get('kind'), date: form.get('date'),
        findings: [...(draft?.findings ?? []), row] });
      setDraft(report);
      setMessage('');
      e.currentTarget.reset();
    } catch { setMessage('Check the date, page, and any duplicate entries.'); }
  }
  async function save() {
    if (!draft || !preview || !approved || busy || !chosen.length || (attach && !pdf)) return;
    setBusy(true);
    setMessage('');
    try {
      const form = new FormData();
      form.set('report', JSON.stringify({ ...draft, findings: chosen }));
      form.set('reviewed', 'yes');
      if (attach && pdf) {
        form.set('includePdf', 'yes');
        form.set('pdf', pdf, 'report.pdf');
      }
      const response = await fetch('/api/genetics', { method: 'POST', headers: { 'X-Health-Account': data.account }, body: form });
      const result = await response.json();
      if (!response.ok) setMessage(result.error || 'Could not save report.');
      else saved(result.id);
    } catch { setMessage('Could not confirm the save. Check your reports before trying again.'); }
    finally { setBusy(false); }
  }
  return <section className="hos-pane hos-stack gene-review">
    <div className="hos-between">
      <h2>{preview ? 'Confirm your import' : draft ? 'Choose findings' : 'Review a report'}</h2>
      <button className="hos-link" disabled={busy} onClick={cancel}>Cancel</button>
    </div>
    <p className="hos-note"><LockKeyhole size={15} /> This draft stays in this tab until you confirm the import.
      Closing the page discards it. Nothing goes to Ask or your vault.</p>
    {!draft && !manual && <div className="gene-options">
      <label className="hos-action"><FileText /> Open review file
        <input aria-label="Open review file" className="gene-file" type="file" accept=".md,.txt" disabled={busy}
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void open(file); }} /></label>
      <button className="hos-link" disabled={busy} onClick={() => setManual(true)}><Plus /> Enter manually</button>
      <p className="hos-note">Choose a Health OS genetics review (.md). For a PDF alone, enter the findings manually.
        You can optionally attach the original at confirmation.</p>
    </div>}
    {manual && !preview && <form className="hos-form gene-manual" onSubmit={manualEntry} autoComplete="off">
      <label>Report source<input required name="source" maxLength={120} placeholder="Provider and report name"
        key={draft?.source} defaultValue={draft?.source} readOnly={!!draft} /></label>
      <label>Date type<select name="kind" key={draft?.dateKind} defaultValue={draft?.dateKind ?? 'Reported'}>
        {(!draft || draft.dateKind === 'Reported') && <option>Reported</option>}
        {(!draft || draft.dateKind === 'Printed') && <option>Printed</option>}</select></label>
      <label>Source date<input required type="date" min="1900-01-01" name="date" key={draft?.date}
        defaultValue={draft?.date} readOnly={!!draft} /></label>
      <label>Section<select name="group">{groups.map(g => <option key={g}>{g}</option>)}</select></label>
      <label>Finding<input name="name" required maxLength={180} /></label>
      <label>Reported result<input name="result" required maxLength={300} /></label>
      <label>Page<input type="number" required min={1} max={9999} defaultValue={1} name="page" /></label>
      <button className="hos-action"><Plus />Add to draft</button>
    </form>}
    {draft && <>
      <div className="gene-stamp"><div><h3>{draft.source}</h3><span>{draft.dateKind} {draft.date}</span></div>
        <strong>{chosen.length} of {draft.findings.length} selected</strong></div>
      <p>Compare the wording with the original. A result covers only what was tested. Unavailable results remain unknown.</p>
      {!preview && <div className="hos-between">
        <button className="hos-action" disabled={!chosen.length} onClick={() => { setPreview(true); setMessage(''); }}>
          Review selected ({chosen.length})</button>
        <button className="hos-link" disabled={!chosen.length} onClick={() => setSelected([])}>Clear selection</button>
      </div>}
      <div className="gene-scroll" key={String(preview)}>
        {groups.map(group => {
          const rows = draft.findings.map((f, i) => ({ f, i })).filter(({ f, i }) =>
            f.group === group && (!preview || selected.includes(i)));
          if (!rows.length) return null;
          const count = rows.filter(({ i }) => selected.includes(i)).length;
          return <details className="gene-group" key={group} open={preview || group === 'Health predispositions' || manual}>
            <summary>{group} <span>{preview ? count : count + ' / ' + rows.length}</span></summary>
            {!preview && <button className="hos-link" onClick={() => toggle(rows.map(r => r.i), count !== rows.length)}>
              {count === rows.length ? 'Clear section' : 'Select section'}</button>}
            {rows.map(({ f, i }) => <label className="gene-finding" key={i}>
              {preview ? <Check /> : <input type="checkbox" checked={selected.includes(i)}
                onChange={e => toggle([i], e.target.checked)} />}
              <FindingText finding={f} />
            </label>)}
          </details>;
        })}
      </div>
      {preview && <>
        <label className="journal-consent"><input type="checkbox" checked={attach} disabled={busy}
          onChange={e => { setAttach(e.target.checked); setPdf(undefined); setApproved(false); }} />
          Store the entire original PDF separately, including any unselected information</label>
        {attach && <label className="hos-form">Original report (PDF, up to 3 MB)
          <input type="file" disabled={busy} accept="application/pdf" onChange={e => {
            setApproved(false);
            const f = e.target.files?.[0];
            if (!f || f.size > 3000000 || f.type !== 'application/pdf') {
              setPdf(undefined); e.target.value = ''; setMessage('Choose a PDF up to 3 MB.'); return;
            }
            setMessage(''); setPdf(f);
          }} /></label>}
        <label className="journal-consent"><input type="checkbox" disabled={busy || (attach && !pdf)}
          checked={approved} onChange={e => setApproved(e.target.checked)} />
          I reviewed these {chosen.length} findings and want to save them{attach ? ' and the full PDF' : ''} in my private account.</label>
        <div className="hos-row">
          <button className="hos-action" disabled={!approved || busy || (attach && !pdf)} onClick={save}>
            <ShieldCheck />{busy ? 'Saving…' : 'Import selected findings'}</button>
          <button className="hos-link" disabled={busy} onClick={() => {
            setPreview(false); setApproved(false); setAttach(false); setPdf(undefined); setMessage('');
          }}>Edit selection</button>
        </div>
      </>}
    </>}
    {message && <p role="alert">{message}</p>}
  </section>;
}

export function FindingText({ finding: f }: { finding: Finding }) {
  const label = flag(f);
  return <span className="gene-text"><strong>{f.name}</strong>
    <span>{f.result}</span>
    <small>Page {f.page}{label && <b> · {label}</b>}</small></span>;
}
