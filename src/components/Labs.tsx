'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { Pin, PinOff } from 'lucide-react';
import { formatDate, markers } from '@/lib/health';
import { Heading, useHealth } from './AppFrame';

type Result = ReturnType<typeof markers> extends Map<string, (infer T)[]> ? T : never;

function LabTrend({ series }: { series: Result[] }) {
  const min = Math.min(...series.map(r => r.value));
  const max = Math.max(...series.map(r => r.value));
  const start = Date.parse(series[0].date);
  const span = Date.parse(series[series.length - 1].date) - start;
  const points = series.map((r, i) => ({
    x: 3 + 94 * (span ? (Date.parse(r.date) - start) / span : i / (series.length - 1)),
    y: max === min ? 50 : 85 - 70 * (r.value - min) / (max - min)
  }));
  return <>
    <div className="hos-between"><b>{series[0].value}</b><b>{series.at(-1)?.value}</b></div>
    <svg width="100%" height="100" role="img" aria-label={'Chronological results: ' + series.map(r => r.value + ' ' + r.unit).join(', ')}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={points.map(p => p.x + ',' + p.y).join(' ')} stroke="var(--tone)" strokeWidth="2.5"
          fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map((p, i) => <circle key={i} cx={p.x + '%'} cy={p.y} r={4} fill="var(--tone)">
        <title>{series[i].date} · {series[i].value} {series[i].unit}</title>
      </circle>)}
    </svg>
    <div className="hos-between hos-sub"><span>{formatDate(series[0].date, true)}</span>
      <span>{formatDate(series[series.length - 1].date, true)}</span></div>
  </>;
}

function Reference({ row }: { row: Result }) {
  const range = row.referenceRange;
  const parts = range.match(/^\s*(-?[\d.]+)\s*[-–]\s*(-?[\d.]+)\s*$/);
  const bound = range.match(/^\s*([<>])=?\s*([\d.]+)\s*$/);
  const low = parts ? Number(parts[1]) : bound?.[1] === '>' ? Number(bound[2]) : null;
  const high = parts ? Number(parts[2]) : bound?.[1] === '<' ? Number(bound[2]) : null;
  const min = Math.min(row.value, low ?? row.value, high ?? row.value);
  const max = Math.max(row.value, low ?? row.value, high ?? row.value);
  const pad = Math.max((max - min) * .25, Math.abs(row.value) * .1, .01);
  const position = (n: number) => ((n - min + pad) / (max - min + 2 * pad)) * 100 + '%';
  return <>
    <div className="hos-ref">Lab reference <b>{range ? range + ' ' + row.unit : 'Not provided'}</b>{row.status && ' · ' + row.status}</div>
    {(parts || bound) && Number.isFinite(min) && Number.isFinite(max) && <div className="hos-scale" aria-hidden="true">
      <span style={{ left: low == null ? 0 : position(low), right: high == null ? 0 : 'calc(100% - ' + position(high) + ')' }} />
      <i style={{ left: position(row.value) }} />
    </div>}
  </>;
}

export function Labs() {
  const params = useSearchParams();
  return <Explorer key={params.toString()} initial={Number(params.get('marker'))} />;
}

function Explorer({ initial }: { initial: number }) {
  const { data, pins, togglePin } = useHealth();
  const [index, setIndex] = useState(initial);
  const [filter, setFilter] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const groups = [...markers(data.panels).values()];
  const visible = groups.map((group, index) => ({ latest: group[group.length - 1], index }))
    .filter(({ latest }) => (latest.testName + ' ' + latest.unit).toLowerCase().includes(filter.trim().toLowerCase()) &&
      (!onlyFlagged || ['high', 'low', 'watch', 'flagged'].includes(latest.status.toLowerCase())));
  const series = groups[index] ?? groups[0];
  const row = series?.at(-1);
  const pinned = row && pins.includes(row.id);

  return <>
    <Heading label={data.panels.length + ' panels'} action={data.source === 'database' &&
      <Link className="hos-action" href="/add?type=lab">Add lab panel</Link>}>Lab results</Heading>
    <div className="hos-tags"><Link href="/ask">Ask about my labs</Link><Link href="/vault">Health vault</Link>
      <Link href="/documents">Documents</Link></div>
    {!row ? <p className="hos-pane">No lab results recorded yet.</p> : <div className="hos-labs">
      <section className="hos-pane">
        <div className="hos-between"><h3>Tracked markers · {visible.length}</h3>
          <button className="hos-link" aria-pressed={onlyFlagged} onClick={() => setOnlyFlagged(!onlyFlagged)}>
            {onlyFlagged ? 'Show all' : 'Latest flagged'}</button></div>
        <input className="journal-search" type="search" aria-label="Search lab markers" value={filter}
          onChange={e => setFilter(e.target.value)} placeholder="Search markers or units" />
        {!visible.length && <p className="hos-note">No matching markers. Try a different name or filter.</p>}
        <div className="hos-laboptions">{visible.map(({ latest: last, index: i }) => {
          return <button key={last.id} className="hos-marker" aria-pressed={row.id === last.id} onClick={() => {
            setIndex(i);
            if (window.matchMedia('(max-width: 689px)').matches) document.getElementById('lab-detail')?.scrollIntoView();
          }}>
            <span>{last.testName} {['high', 'low', 'watch', 'flagged'].includes(last.status.toLowerCase()) &&
              <small className="journal-flag">{last.status}</small>} {pins.includes(last.id) && <Pin size={14} />}</span><span>{last.value} {last.unit}</span>
          </button>;
        })}</div>
      </section>
      <article className="hos-pane" id="lab-detail">
        <div className="hos-between"><h2>{row.testName} · {row.value} {row.unit}</h2>
          <button className="hos-link" aria-pressed={pinned} onClick={() => togglePin(row.id)}>
            {pinned ? <PinOff /> : <Pin />}{pinned ? 'Unpin' : 'Pin to Today'}
          </button>
        </div>
        <Reference row={row} />
        {series.length > 1 && <LabTrend series={series} />}
        {[...series].reverse().map((r, i) => {
          const doc = data.documents.find(d => d.id === r.documentId);
          return <div className="hos-labrow" key={i}>
            <b>{formatDate(r.date, true)}</b><span><strong>{r.value}</strong> {r.unit}</span>
            <small>{[r.provider, r.panel].filter(Boolean).join(' · ')}</small><small>{[r.referenceRange, r.status].filter(Boolean).join(' · ')}</small>
            {doc && <Link className="hos-link" href={'/documents#' + doc.id}>{doc.title}</Link>}
          </div>;
        })}
        <p className="hos-source">For your visit · How does this result compare with my previous panels, and when should we repeat it?</p>
      </article>
    </div>}
  </>;
}
