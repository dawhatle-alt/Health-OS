'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, CalendarDays, ChevronRight, Dumbbell, FileText, FlaskConical, HeartPulse, Pill } from 'lucide-react';
import { around, formatDate, latest, requestedDay, trendKeys, measures, number, offset, type Measure } from '@/lib/health';
import type { HealthEvent } from '@/lib/types';
import { ChartCard, tone } from './ChartCard';
import { Heading, useHealth } from './AppFrame';

export function EventList({ items, select, active }: {
  items: HealthEvent[]; select?: (e: HealthEvent) => void; active?: string;
}) {
  if (!items.length) return <p className="hos-note">No timeline entries here.</p>;
  return <>{items.map(e => {
    const Icon = e.type === 'Workout' ? Dumbbell : e.type === 'Vital' ? HeartPulse :
      e.type === 'Lab panel' ? FlaskConical : e.type === 'Document' ? FileText :
      /Medication|Supplement/.test(e.type) ? Pill : CalendarDays;
    const content = <>
      <span className="hos-eventicon" style={tone(Icon === HeartPulse ? 'var(--rose)' : Icon === FlaskConical ? 'var(--violet)' : 'var(--tone)')}><Icon /></span>
      <span className="hos-eventtext">{e.title}<small>{formatDate(e.eventAt, true)} · {e.type}</small></span>
      <ChevronRight />
    </>;
    return select ? <button key={e.id} className="hos-listbutton" aria-pressed={active === e.id}
      onClick={() => select(e)}>{content}</button> :
      <Link key={e.id} className="hos-listbutton" href={'/timeline?event=' + encodeURIComponent(e.id)}>{content}</Link>;
  })}</>;
}

function Metrics({ metric, onChange }: { metric: Measure; onChange: (key: Measure) => void }) {
  return <div className="hos-tags">{trendKeys.map(k =>
    <button key={k} aria-pressed={metric === k} onClick={() => onChange(k)}>{measures[k][0]}</button>)}</div>;
}

export function Trends() {
  const params = useSearchParams();
  return <Explore key={params.toString()} />;
}

function Explore() {
  const { data, events } = useHealth();
  const params = useSearchParams();
  const initial = trendKeys.find(k => k === params.get('metric')) ?? 'readinessScore';
  const requested = requestedDay(params.get('day'), data.today);
  const anchor = requested ?? latest(data.metrics, initial)?.date ?? data.today;
  const [metric, setMetric] = useState(initial);
  const [end, setEnd] = useState(anchor);
  const [day, setDay] = useState(anchor);
  const [label, unit] = measures[metric];
  const value = data.metrics.find(row => row.date === day)?.[metric];
  const sameDay = events.filter(e => e.eventAt === day);
  const { before } = around(data.metrics, metric, day);

  return <>
    <Heading label="Daily readings" action={<label className="hos-row">Through
      <input type="date" value={end} max={data.today} onChange={e => {
        const date = e.target.value;
        if (date && e.target.validity.valid) { setEnd(date); setDay(date); }
      }} /></label>}>Your trends</Heading>
    <Metrics metric={metric} onChange={key => {
      setMetric(key);
      if (!requested && !data.metrics.some(r => r.date <= end && r.date >= offset(end, -29) && r[key] != null)) {
        const date = latest(data.metrics, key)?.date ?? end;
        setDay(date); setEnd(date);
      }
    }} />
    {metric === 'weightLb' && data.source === 'database' && <div className="hos-between">
      <p className="hos-note">Latest scale weight per day. A manual vital takes priority on the same date.</p>
      <Link className="hos-link" href="/scale">Scale history and body composition <ArrowRight /></Link>
    </div>}
    {(metric === 'systolicBp' || metric === 'diastolicBp') && <div className="hos-between">
      <p className="hos-note">Each point is the daily average. Days without readings are left blank.</p>
      <Link className="hos-link" href="/blood-pressure">Compare both pressures and view individual readings <ArrowRight /></Link>
    </div>}
    <ChartCard key={end} title={label + ' trend'} rows={data.metrics} keys={[metric]} end={end}
      initialDays={params.get('range') === '7' ? 7 : 30} events={new Set(events.map(e => e.eventAt))}
      selected={day} onSelect={setDay} />
    <div className="hos-lower">
      <article className="hos-pane">
        <div className="hos-overline">{formatDate(day, true)}</div>
        <h2>{label} · {value == null ? 'No reading' : number(value) + ' ' + unit}</h2>
        <p>{before.mean == null ? 'No prior readings in the previous 30 days.' :
          'Prior 30-day average · ' + number(before.mean) + ' ' + unit + ' from ' + before.count + ' days.'}</p>
        <div className="hos-source">Select a date on the chart or use the arrow keys.</div>
      </article>
      <article className="hos-pane"><h3>On the same day</h3><EventList items={sameDay} />
        <Link href="/timeline" className="hos-link">View timeline <ArrowRight /></Link>
      </article>
    </div>
  </>;
}

export function Timeline() {
  const params = useSearchParams();
  return <History key={params.toString()} />;
}

function History() {
  const { events, data } = useHealth();
  const params = useSearchParams();
  const index = Math.max(0, events.findIndex(e => e.id === params.get('event')));
  const [id, setId] = useState(events[index]?.id);
  const [filter, setFilter] = useState('All');
  const [metric, setMetric] = useState<Measure>('readinessScore');
  const [limit, setLimit] = useState(Math.max(12, index + 1));
  const filtered = events.filter(e => filter === 'All' || e.type === filter);
  const item = filtered.find(e => e.id === id) ?? filtered[0];
  const stats = item && around(data.metrics, metric, item.eventAt);
  const [label, unit] = measures[metric];

  return <>
    <Heading label="Records in context" action={data.source === 'database' && <Link className="hos-action" href="/add?type=event">Add event</Link>}>
      Health timeline
    </Heading>
    <div className="hos-tags">{['All', ...new Set(events.map(e => e.type))].map(t =>
      <button key={t} aria-pressed={filter === t} onClick={() => { setFilter(t); setLimit(12); }}>{t}</button>)}</div>
    {!item ? <p className="hos-pane">Add a record to start your timeline.</p> :
      <div className="hos-grid">
        <div className="hos-stack">
          <article className="hos-pane">
            <div className="hos-overline">{formatDate(item.eventAt, true)} · {item.type}</div>
            <h2>{item.title}</h2><p className="hos-note">{item.description}</p>
            <div className="hos-source"><Metrics metric={metric} onChange={setMetric} /></div>
            <div className="hos-compare">{([['30 days before', stats.before], ['30 days after', stats.after]] as const)
              .map(([title, stat]) => <div key={title}><small>{title}</small>
                <h2>{stat.mean == null ? '—' : number(stat.mean) + ' ' + unit}</h2>
                <small>{stat.count} days recorded</small></div>)}</div>
            <p className="hos-note">{label} averages exclude the event date. Changes do not establish cause.</p>
            <Link className="hos-link" href={'/trends?metric=' + metric + '&day=' + item.eventAt}>Explore this date <ArrowRight /></Link>
          </article>
        </div>
        <article className="hos-pane"><h3>{filtered.length} entries</h3>
          <EventList items={filtered.slice(0, limit)} select={event => setId(event.id)} active={item.id} />
          {limit < filtered.length && <button className="hos-link" onClick={() => setLimit(limit + 12)}>Show more</button>}
        </article>
      </div>}
  </>;
}
