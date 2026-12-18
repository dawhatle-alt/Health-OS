'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { calendar, formatDate, measures, number, type Measure, type Reading } from '@/lib/health';

export const color = (key: Measure) => 'var(--' + measures[key][2] + ', currentColor)';
export const tone = (hue: string) => ({ '--hue': hue } as CSSProperties);

function line(values: (number | null | undefined)[], x: (index: number) => number, y: (v: number) => number) {
  return values.map((v, i) => v == null ? '' :
    (values[i - 1] == null ? 'M' : 'L') + x(i) + ',' + y(v)).join(' ');
}

export function Sparkline({ rows, metric }: { rows: Reading[]; metric: Measure }) {
  const series = rows.map(r => r[metric]);
  const values = series.filter((v): v is number => v != null);
  if (!values.length) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const x = (i: number) => 3 + 94 * i / Math.max(1, series.length - 1);
  const y = (v: number) => max === min ? 16 : 28 - 24 * (v - min) / (max - min);
  return <svg className="hos-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
    <path d={line(series, x, y)} fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    {series.map((v, i) => v != null && series[i + 1] == null &&
      <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="currentColor" />)}
  </svg>;
}

type Props = {
  title: string;
  rows: Reading[];
  keys: Measure[];
  end: string;
  initialDays?: number;
  pressureDays?: number;
  events?: Set<string>;
  selected?: string;
  onSelect?: (date: string) => void;
};

export function ChartCard({ title, rows, keys, end, events, initialDays = 30, pressureDays, selected, onSelect }: Props) {
  const [range, setDays] = useState(initialDays);
  const days = pressureDays ?? range;
  const [cursor, setCursor] = useState(end);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const fill = useId();
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const points = calendar(rows, end, days);
  const values = points.flatMap(row => keys.map(key => row[key])).filter((v): v is number => v != null);
  const index = points.findIndex(row => row.date === (selected ?? cursor));
  const pos = index < 0 ? days - 1 : index;
  const current = points[pos];
  const height = width < 500 ? 222 : 254;
  const left = keys.includes('steps') ? 64 : 48, right = Math.max(left + 1, width - 18), top = 16, bottom = height - 42;
  const min = Math.min(...values), max = Math.max(...values);
  const precision = pressureDays || keys.every(k => measures[k][1] === 'pt') ? 1 : 0.1;
  const step = values.length ? Math.max(precision, Math.ceil((max - min) / (3 * precision)) * precision) : 1;
  const low = values.length ? Math.floor(min / step) * step - (min === max ? step : 0) : 0;
  const ticks = values.length ? Math.max(2, Math.ceil((max - low) / step)) : 3;
  const x = (i: number) => left + (right - left) * i / (days - 1);
  const y = (v: number) => bottom - (v - low) / (step * ticks) * (bottom - top);
  const n = Math.min(days, width < 280 ? 2 : width < 360 ? 3 : width < 500 ? 4 : 5);
  const label = (key: Measure) => measures[key][0];
  const summary = keys.map(k => label(k) + ' ' + (current[k] == null ? '—' : number(current[k]) + ' ' + measures[k][1])).join(', ');

  function explore(i: number) {
    if (pressureDays) {
      const observed = points.flatMap((p, j) => p.systolicBp == null ? [] : [j]);
      if (!observed.length) return;
      i = observed.reduce((a, b) => Math.abs(i - a) <= Math.abs(i - b) ? a : b);
    }
    select(points[i].date);
  }

  function select(day: string) {
    setCursor(day);
    onSelect?.(day);
  }

  return <article className="hos-pane hos-chartpane">
    <div className="hos-between">
      <h2>{title}</h2>
      {!pressureDays && <div className="hos-ranges" role="group" aria-label="Time range">
        {[7, 30, 90, 365].map(d => <button key={d} aria-pressed={days === d}
          aria-label={d + ' days'} onClick={() => {
            setDays(d);
            if (days - pos > d) select(end);
          }}>{d === 365 ? '1Y' : d + 'D'}</button>)}
      </div>}
    </div>
    <div className="hos-legend">{keys.map(k =>
      <span key={k} style={tone(color(k))}>{label(k)} ({measures[k][1]})</span>)}</div>
    <div ref={host} className="hos-plot">
      {!values.length ? <p className="hos-note">No readings in these {days} days.</p> : <>
        <svg role="img" height={height} aria-label={title + ' from ' + points[0].date + ' through ' + end}>
          <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={color(keys[0])} stopOpacity=".18" />
            <stop offset="1" stopColor={color(keys[0])} stopOpacity="0" />
          </linearGradient></defs>
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const val = low + i * step;
            return <g key={i}><path d={'M' + left + ' ' + y(val) + 'H' + right} stroke="var(--grid, currentColor)" />
              <text x={left - 7} y={y(val) + 4} textAnchor="end">{number(val)}</text></g>;
          })}
          {Array.from({ length: n }, (_, j) => {
            const i = Math.round(j * (days - 1) / (n - 1));
            return <text key={i} x={x(i)} y={height - 10} textAnchor={!j ? 'start' : j === n - 1 ? 'end' : 'middle'}>
              {days > 365 ? points[i].date.slice(0, 7) : formatDate(points[i].date)}
            </text>;
          })}
          {keys.map((k, j) => {
            const series = points.map(r => r[k]);
            // In the BP overview connect only measured days. Keep real calendar spacing.
            const path = pressureDays
              ? series.flatMap((v, i) => v == null ? [] : [x(i) + ',' + y(v)]).map((xy, i) => (i ? 'L' : 'M') + xy).join(' ')
              : line(series, x, y);
            return <g key={k}>
              {!pressureDays && !j && series.every(v => v != null) && <path fill={'url(#' + fill + ')'}
                d={path + ' L' + right + ',' + bottom + ' H' + left + 'Z'} />}
              <path d={path} className="trace" stroke={color(k)} strokeWidth="3" strokeLinecap="round" fill="none"
                strokeDasharray={j ? '6 5' : undefined} strokeLinejoin="round" />
              {series.map((v, i) => v != null && (pressureDays || (keys.length === 1 && days <= 30) ||
                (series[i - 1] == null && series[i + 1] == null)) &&
                <circle key={i} cx={x(i)} cy={y(v)} r={pressureDays && pressureDays > 180 ? 2.25 : 3.25} fill={color(k)} />)}
            </g>;
          })}
          {events && points.map((p, i) => events.has(p.date) &&
            <circle key={p.date} cx={x(i)} cy={bottom + 10} r="2.5" fill="var(--hot)" />)}
          <path d={'M' + x(pos) + ' ' + top + 'V' + bottom} stroke="currentColor" opacity=".72" strokeDasharray="3 3" />
          {keys.map(k => current[k] != null && <circle key={k} cx={x(pos)} cy={y(current[k])}
            r="6" fill={color(k)} stroke="var(--paper, currentColor)" strokeWidth="2.5" />)}
        </svg>
        <input type="range" min={0} max={days - 1} value={pos} style={{ left: left - 8, width: Math.max(16, right - left + 16) }} aria-label="Explore daily readings"
          aria-valuetext={current.date + ', ' + summary} onChange={e => explore(e.target.valueAsNumber)}
          onClick={e => { if (pressureDays) explore(e.currentTarget.valueAsNumber); }}
          onKeyDown={e => {
            if (!pressureDays || !['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 1;
            for (let i = pos + step; i >= 0 && i < days; i += step) {
              if (points[i].systolicBp != null) { select(points[i].date); break; }
            }
          }} />
      </>}
    </div>
    <div className="hos-caption" aria-live="polite">
      <b>{formatDate(current.date, true)}</b>{summary}
      {events && <span className="hos-dot" style={tone('var(--hot)')}>Timeline entry</span>}
    </div>
  </article>;
}
