'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Dna, FileText, LockKeyhole, Plus, ShieldCheck, Trash2, ArrowUpRight } from 'lucide-react';
import { groups, flag, statuses, type GeneticReport, type Finding } from '@/lib/genetics';
import { formatDate } from '@/lib/health';
import { Heading, useHealth } from './AppFrame';
import { FindingText, GeneticReview } from './GeneticReview';

type Change = (method: 'PATCH' | 'DELETE', fields: object) => Promise<void>;

function Clinical({ finding, index, change, busy }: { finding: Finding; index: number; change: Change; busy: boolean }) {
  const { data } = useHealth();
  const last = finding.review;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void change('PATCH', { index, review: Object.fromEntries(form) });
  }
  return <details className="gene-entry">
    <summary><FindingText finding={finding} />
      <span className="gene-status">{last?.status ?? 'Unreviewed'}</span></summary>
    <form className="hos-form" onSubmit={submit} autoComplete="off">
      <p className="hos-note">Record your follow-up here. Only mark a result confirmed after clinical confirmation.
        The original finding stays unchanged.</p>
      <label>Review status<select name="status" defaultValue={last?.status ?? statuses[0]}>
        {statuses.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Review date<input type="date" name="date" min="1900-01-01" max={data.today} required defaultValue={last?.date ?? data.today} /></label>
      <label>Private review note<textarea name="note" maxLength={600} rows={3} defaultValue={last?.note} /></label>
      <button className="hos-action" disabled={busy}>Save clinical review</button>
    </form>
  </details>;
}

function SavedReport({ report, refresh }: { report: GeneticReport; refresh: (message: string) => void }) {
  const { data } = useHealth();
  const [tab, setTab] = useState('All');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const rows = report.findings.map((f, i) => ({ f, i }));
  const priority = (f: Finding) => flag(f) === 'Worth discussing' || f.review?.status === 'Discuss with clinician';
  const visible = rows.filter(({ f }) => (tab === 'All' || tab === f.group || (tab === 'Follow-up' && priority(f))) &&
    (f.name + ' ' + f.result).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(priority(b.f)) - Number(priority(a.f)));
  const tabs = ['All', 'Follow-up', ...groups.filter(group => rows.some(r => r.f.group === group))];
  async function change(method: 'PATCH' | 'DELETE', fields: object) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/genetics', { method,
        headers: { 'Content-Type': 'application/json', 'X-Health-Account': data.account },
        body: JSON.stringify({ id: report.id, revision: report.revision, ...fields }) });
      if (!response.ok) setError((await response.json()).error);
      else refresh(method === 'DELETE' ? 'Report deleted.' : 'Clinical review saved.');
    } catch { setError('Unable to confirm the change. Reload your reports.'); }
    finally { setBusy(false); }
  }
  return <section className="hos-pane hos-stack gene-saved">
    <div className="hos-between">
      <div><div className="hos-overline">Source report</div><h2>{report.source}</h2>
        <p className="hos-note">{report.dateKind} {formatDate(report.date, true)} · {rows.length} findings</p></div>
      {report.hasPdf && <a download className="hos-link" href={'/api/genetics?pdf=' + report.id}><FileText />Download PDF</a>}
    </div>
    <div className="hos-tags">{tabs.map(t => <button key={t} aria-pressed={tab === t}
      onClick={() => { setTab(t); setQuery(''); }}>{t}</button>)}</div>
    <input type="search" aria-label="Search findings" autoComplete="off" placeholder="Search this report" value={query}
      onChange={e => setQuery(e.target.value)} />
    <p className="hos-note">Open a finding to update its clinical review. Follow-up highlights reported increases in risk
      and findings you marked for discussion. Missing results stay unknown.</p>
    {error && <p role="alert">{error}</p>}
    <div key={report.revision} className="gene-scroll">{visible.map(({ f, i }) =>
      <Clinical key={i} finding={f} index={i} busy={busy} change={change} />)}
      {!visible.length && <p>No matching findings.</p>}</div>
    <div className="hos-between">
      <span className="hos-note">Results reflect only the variants covered by the source.</span>
      <button disabled={busy} className="hos-link gene-remove" onClick={() => {
        if (confirm('Permanently delete this report, its findings, clinical reviews and any source PDF? This cannot be undone.'))
          void change('DELETE', { confirmed: true });
      }}><Trash2 size={16} />Delete report</button>
    </div>
  </section>;
}

function Library({ active, open }: { active: string; open: () => void }) {
  const [reports, setReports] = useState<GeneticReport[]>();
  const [current, setCurrent] = useState(active);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/genetics', { cache: 'no-store', signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error();
      const result = await response.json();
      if (!controller.signal.aborted) setReports(result.reports);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [version]);
  function refresh(text: string) {
    setMessage(text); setError(false); setReports(undefined); setVersion(v => v + 1);
  }
  if (error) return <div className="hos-pane hos-between" role="alert">Could not load your private reports.
    <button className="hos-link" onClick={() => refresh('')}>Retry</button></div>;
  if (!reports) return <p role="status">Loading private reports…</p>;
  const report = reports.find(r => r.id === current) ?? reports[0];
  return <>
    {message && <p role="status">{message}</p>}
    {!report ? <section className="hos-pane gene-welcome">
      <div className="gene-emblem"><Dna size={48} /></div>
      <div className="hos-stack"><div className="hos-overline">Your first report</div>
        <h2>Choose what to keep</h2>
        <p>Open a review file or enter findings by hand. Check each result against your source before saving.
          You can add a clinical review later.</p>
        <button className="hos-action" onClick={open}><FileText />Review a report</button>
      </div>
    </section> : <>
      {reports.length > 1 && <label className="hos-form">Source report
        <select value={report.id} onChange={e => setCurrent(e.target.value)}>
          {reports.map((r, i) => <option key={r.id} value={r.id}>{i + 1}. {r.source} · {r.date} · {r.findings.length} findings</option>)}
        </select></label>}
      <SavedReport key={report.id} report={report} refresh={refresh} />
      <div className="hos-tags"><Link href="/labs">Lab results <ArrowUpRight /></Link><Link href="/trends">Trends <ArrowUpRight /></Link>
        <Link href="/ask">Ask about a finding <ArrowUpRight /></Link><Link href="/vault">Obsidian vault <ArrowUpRight /></Link></div>
    </>}
  </>;
}

export function Genetics() {
  const { data } = useHealth();
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState('');
  const [message, setMessage] = useState('');
  function open() { setMessage(''); setEditing(true); }
  return <>
    <Heading label="Private records" action={!editing && data.source === 'database' &&
      <button className="hos-action" onClick={open}><Plus />Add report</button>}>Genetics</Heading>
    {data.source !== 'database' ? <p>Genetics requires a private account.</p> : <>
      {message && <p role="status">{message}</p>}
      {editing ? <GeneticReview cancel={() => setEditing(false)} saved={id => {
        setActive(id); setMessage('Selected findings saved privately.'); setEditing(false);
      }} /> : <Library active={active} open={open} />}
      <div className="gene-foot">
        <article className="hos-pane"><LockKeyhole /><div><h3>Private by default</h3>
          <p>Saved findings and source PDFs are encrypted. Ask and vault exports each require a separate selection.</p></div></article>
        <article className="hos-pane"><ShieldCheck /><div><h3>Reported findings</h3>
          <p>Genetic risk is not a diagnosis. Check important results with a clinician before making medical decisions.</p></div></article>
      </div>
    </>}
  </>;
}
