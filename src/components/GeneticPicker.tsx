'use client';

import { useState } from 'react';
import { Dna } from 'lucide-react';
import Link from 'next/link';
import type { GeneticReport, SelectedFinding } from '@/lib/genetics';

export function GeneticPicker({ selected, change }: {
  selected: SelectedFinding[]; change: (next: SelectedFinding[]) => void;
}) {
  const [reports, setReports] = useState<GeneticReport[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  async function toggle() {
    if (reports || selected.length) { change([]); setReports(undefined); setQuery(''); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/genetics', { cache: 'no-store' });
      if (!response.ok) throw Error();
      setReports((await response.json()).reports);
    } catch { setError('Could not load private reports. Try again.'); }
    finally { setBusy(false); }
  }
  return <div className="gene-picker">
    <button className="hos-link" aria-expanded={!!reports} onClick={toggle} disabled={busy}><Dna />
      {busy ? 'Loading…' : reports || selected.length ? 'Remove genetics' : 'Choose genetic findings'}</button>
    {!!selected.length && <strong> · {selected.length} selected</strong>}
    {!reports && selected.length > 0 && <p className="hos-note">Remove these findings to choose a different set.</p>}
    {error && <p role="alert">{error}</p>}
    {reports && <><p className="hos-note">Only checked findings can be included in this question. PDFs, source names and clinical notes stay private.</p>
      {reports.length === 0 ? <Link className="hos-link" href="/genetics">Review a report in Genetics</Link> : <>
        <input type="search" autoComplete="off" value={query} aria-label="Filter genetic findings" placeholder="Filter findings"
          onChange={e => setQuery(e.target.value)} />
        <div className="gene-scroll">
          {reports.map(report => <div key={report.id}>
            <h3>{report.source} · {report.date}</h3>
            {report.findings.map((f, index) => {
              if (!(f.name + ' ' + f.result + ' ' + f.group).toLowerCase().includes(query.trim().toLowerCase())) return null;
              const match = (s: SelectedFinding) => s.report.id === report.id && s.index === index;
              return <label className="gene-finding" key={index}>
                <input type="checkbox" checked={selected.some(match)} onChange={e => change(e.target.checked
                  ? [...selected, { report, index }] : selected.filter(item => !match(item)))} />
                <span className="gene-text"><strong>{f.name}</strong><span>{f.result}</span><small>{f.group} · Page {f.page}</small></span>
              </label>;
            })}
          </div>)}
        </div>
      </>}
    </>}
  </div>;
}
