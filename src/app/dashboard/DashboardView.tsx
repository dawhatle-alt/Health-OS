'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight, Heart, HeartPulse, Moon, Scale, Sunrise } from 'lucide-react';
import { calendar, change, formatDate, latest, markers, measures, number, offset, type Reading } from '@/lib/health';
import { ChartCard, Sparkline, color, tone } from '@/components/ChartCard';
import { useHealth } from '@/components/AppFrame';
import { EventList } from '@/components/Trends';

function Wave() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      const scale = Math.min(window.devicePixelRatio, 2);
      node.width = w * scale;
      node.height = h * scale;
      ctx.scale(scale, scale);
      const wash = ctx.createLinearGradient(0, 0, w, 0);
      for (const [t, opacity] of [[0, 0], [.28, .01], [.48, .16], [.65, .59], [.83, .21], [1, .73]]) {
        wash.addColorStop(t, 'rgba(115,248,214,' + opacity + ')');
      }
      ctx.strokeStyle = wash;
      ctx.lineWidth = .72;
      for (let j = 0; j < 49; j++) {
        const n = j / 48;
        ctx.beginPath();
        ctx.moveTo(0, h * (.7 + n * .6));
        ctx.bezierCurveTo(.23*w, h*(.1+n), .27*w, h*(1.34-.21*n), .5*w, h*(.73+n*.3));
        ctx.bezierCurveTo(.71*w, h*(.19+.72*n), .64*w, h*(.91-.78*n), .83*w, h*(.61-.28*n));
        ctx.bezierCurveTo(.94*w, h*(.42-.17*n), .96*w, h*(.05+.89*n), 1.08*w, h*(.17+.39*n));
        ctx.stroke();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={canvas} aria-hidden="true" />;
}

function Dial({ score }: { score: number }) {
  return <div className="hos-instrument" role="img" aria-label={'Readiness ' + score + ' out of 100'}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <defs><linearGradient id="lume" x1="0%" y1="100%" x2="60%" y2="0%">
        <stop offset="0%" stopColor="#209e9c" /><stop offset="65%" stopColor="#70f3cf" />
        <stop offset="100%" stopColor="#d4ffe6" />
      </linearGradient></defs>
      <circle cx="100" cy="100" r="91" fill="none" stroke="#b3f3e1" opacity=".62" strokeWidth="5" strokeDasharray="1 4.718" />
      <circle cx="100" cy="100" r="79" fill="none" stroke="#aae8e0" strokeOpacity=".15" strokeWidth="9" />
      {score > 0 && <circle cx="100" cy="100" r="79" transform="rotate(-90 100 100)" pathLength="100"
        strokeDasharray={score + ' ' + (100 - score)} strokeLinecap="round" fill="none" stroke="url(#lume)" strokeWidth="9" />}
      <circle cx="100" cy="21" r="4.7" transform={'rotate(' + score * 3.6 + ' 100 100)'} fill="#f6fff6" />
    </svg>
    <div className="hos-dial"><span>Readiness</span><strong>{score}</strong><small>Oura score</small></div>
  </div>;
}

function summary(rows: Reading[], date: string) {
  const statements = (['readinessScore', 'sleepScore', 'hrvMs', 'weightLb'] as const).flatMap(key => {
    const point = latest(rows, key);
    if (!point || point.date !== date || point.delta == null) return [];
    const [label, unit] = measures[key];
    const diff = Number(point.delta.toFixed(1));
    if (!diff) return [label + ' held steady.'];
    const suffix = unit === 'pt' ? (Math.abs(diff) === 1 ? 'point' : 'points') : unit;
    return [label + (diff > 0 ? ' rose ' : ' fell ') + Math.abs(diff) + ' ' + suffix + '.'];
  });
  return statements.length ? 'Over seven days · ' + statements.slice(0, 2).join(' ') :
    'Your latest readings are ready. Weekly comparisons appear when the same day last week is available.';
}

const cards = [
  ['sleepScore', Moon], ['hrvMs', HeartPulse], ['restingHeartRateBpm', Heart], ['weightLb', Scale]
] as const;

export function DashboardView() {
  const { data, events, name, pins } = useHealth();
  const { metrics } = data;
  const end = metrics.at(-1)?.date;
  const score = metrics.at(-1)?.readinessScore;
  const focus = (['readinessScore', 'sleepScore', 'weightLb', 'hrvMs', 'restingHeartRateBpm', 'activityScore',
    'sleepHours', 'systolicBp', 'diastolicBp', 'temperatureDeviation', 'respiratoryRate', 'stressScore'] as const).find(key => metrics.at(-1)?.[key] != null);
  const first = name.trim().split(' ')[0];
  const groups = markers(data.panels);
  const link = data.source === 'demo' ? '/trends' : '/imports';

  return <>
    <section className="hos-hero">
      <Wave />
      <div className="hos-brief">
        <div className="hos-date"><Sunrise />{end ? 'Latest readings · ' + formatDate(end, true) : 'Your daily brief'}</div>
        <h1>{end ? data.greeting : 'Welcome'}{first && <>, <em>{first}</em></>}.</h1>
        <p>{end ? summary(metrics, end) : 'Import Oura data or log a measurement to see your first trends.'}</p>
        <Link className="hos-action" href={end ? '/trends?range=7&metric=' + (focus ?? 'readinessScore') + '&day=' + end : link}>
          {end ? 'See the week' : 'Import data'} <ArrowRight />
        </Link>
      </div>
      {score != null && <Dial score={score} />}
    </section>
    {end && <section className="hos-metrics" aria-label="Latest readings">
      {cards.map(([key, Icon]) => {
        const point = latest(metrics, key);
        const [label, unit] = measures[key];
        return <Link key={key} href={'/trends?metric=' + key} style={tone(color(key))}>
          <span className="hos-key"><Icon />{label}</span>
          <span className="hos-value">{point ? number(point.value) : '—'}<small>{unit === 'pt' ? '/ 100' : unit}</small></span>
          {point && <Sparkline rows={calendar(metrics, point.date, 21)} metric={key} />}
          <span className="hos-sub">{!point ? 'No reading yet' : point.date !== end ? formatDate(point.date, true) :
            point.delta == null ? 'No weekly comparison' : <><b>{change(point.delta, key)}</b> vs last week</>}</span>
        </Link>;
      })}
    </section>}
    <div className="hos-grid">
      {end && metrics.some(r => r.date >= offset(end, -29) && (r.readinessScore != null || r.sleepScore != null)) ?
        <ChartCard title="Sleep & readiness" end={end} rows={metrics} keys={['readinessScore', 'sleepScore']} /> :
        end && focus ? <ChartCard title={measures[focus][0] + ' trend'} rows={metrics} keys={[focus]} end={end} /> :
        <article className="hos-pane">
          <h2>Build your daily brief</h2><p className="hos-note">Add Oura scores to compare sleep with readiness.</p>
          <Link className="hos-link" href="/imports">Import readings <ArrowRight /></Link>
        </article>}
      <article className="hos-pane">
        <div className="hos-between"><h2>Recent activity</h2><Link className="hos-link" href="/timeline">View all <ArrowRight /></Link></div>
        <EventList items={events.slice(0, 3)} />
      </article>
    </div>
    {pins.length > 0 && <section className="hos-pane"><h2>Pinned labs</h2>
      {pins.map(id => {
        const row = groups.get(id)?.at(-1);
        return row && <Link key={id} className="hos-marker" href={'/labs?marker=' + [...groups.keys()].indexOf(id)}>
          <b>{row.testName} · {row.value} {row.unit}</b> {formatDate(row.date, true)}
        </Link>;
      })}
    </section>}
    <div className="hos-tags">
      <Link href="/blood-pressure">Blood pressure</Link><Link href="/insights">What changed</Link><Link href="/goals">My progress</Link>
      <Link href="/visit">Visit summary</Link><Link href="/imports">Import data</Link>
    </div>
  </>;
}
