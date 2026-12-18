'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useId, useState, type CSSProperties } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight,
  CircleGauge, Dumbbell, FlaskConical, Flame, Footprints, Heart, HeartPulse, Moon,
  Salad, Scale, Utensils, type LucideIcon
} from 'lucide-react';
import { useHealth } from '@/components/AppFrame';
import { SleepReadiness } from '@/components/SleepReadiness';
import { calendar, formatDate, number, latest, offset, markers, type Reading, type Measure } from '@/lib/health';
import { totals } from '@/lib/journal';
import produce from './produce.png';

type DayProps = { rows: Reading[]; day: string };
const fmt = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
const titleDate = (date: string) => new Date(date).toLocaleDateString('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});
const weekday = (date: string) => new Date(date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

// A gap starts a new path. Isolated readings stay visible as dots.
function Mini({values,dual=false}:{values:(number|null|undefined)[][];dual?:boolean}){
 const id=useId();
 const all=values.flat().filter((x):x is number=>x!=null),max=Math.max(...all),min=Math.min(...all);
 if(!all.length)return null;
 const y=(v:number)=>max===min?32:53-43*(v-min)/(max-min);
 return <svg viewBox="0 0 240 64" preserveAspectRatio="none" aria-hidden="true" className="mini">
  {dual&&[12,33,54].map(h=><path d={'M2 '+h+'H238'} stroke="var(--grid)" strokeDasharray="3,4" key={h}/>)}
  {values.map((series,j)=>{
    const x=(i:number)=>4+232*i/(Math.max(1,series.length-1));
    let d='',fill='';
    for(let i=0;i<series.length;i++){
      const v=series[i], previous=series[i-1]; if(v==null)continue;
      if(previous==null){d+='M'+x(i)+' '+y(v);fill+='M'+x(i)+' 64L'+x(i)+' '+y(v)}
      else {const dx=(x(i)-x(i-1))*.42;const segment='C'+(x(i-1)+dx)+' '+y(previous)+','+(x(i)-dx)+' '+y(v)+','+x(i)+' '+y(v);d+=segment;fill+=segment;}
      if(series[i+1]==null)fill+='L'+x(i)+' 64Z';
    }
    const c=j?'var(--sea)':'var(--accent)';
    return <g key={j}>
     <defs><linearGradient id={id+j} x1="0" x2="0" y1="0" y2="1">
     <stop stopColor={c} stopOpacity=".29"/><stop offset="1" stopColor={c} stopOpacity=".005"/></linearGradient></defs>
     {!dual&&<path fill={'url(#'+id+j+')'} d={fill}/>}
     <path d={d} stroke={c} strokeWidth={dual?2.3:2.6} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="trace"/>
     {series.map((v,i)=>v!=null&&(i===series.length-1||series[i-1]==null&&series[i+1]==null)&&<circle key={i} cx={x(i)} cy={y(v)} r={3.3} fill={c}/>)}
    </g>
  })}
 </svg>
}

function Score({ score, warm }: { score: number; warm: boolean }) {
  const angle = Math.max(0, Math.min(100, score)) * 3.6;
  return <div className={'dial' + (warm ? ' warm' : '')} aria-label={score + ' out of 100'} role="img"
    style={{ '--angle': angle + 'deg' } as CSSProperties}>
    <div className="rim" /><div className="band" />
    <div className="inner"><strong>{score}</strong><span>/ 100</span></div>
  </div>;
}

function Label({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return <div className="tile-label"><Icon /><span>{title}</span><ArrowUpRight className="corner" /></div>;
}

function Delta({ point, unit }: { point: ReturnType<typeof latest>; unit: string }) {
  if (point?.delta == null) return <span className="since">No weekly comparison</span>;
  const n = Number(point.delta.toFixed(1));
  const Icon = n > 0 ? ArrowUpRight : ArrowDownRight;
  return <span className="since"><b>
    {n !== 0 && <><Icon /><span className="hos-reader">{n > 0 ? 'Up ' : 'Down '}</span></>}
    {Math.abs(n)} {unit}
  </b> vs last week</span>;
}

function Vital({ rows, day, k, title, Icon, accent, unit }: DayProps & {
  k: Measure; title: string; Icon: LucideIcon; accent: string; unit: string;
}) {
  const point = latest(rows, k), end = point?.date ?? day;
  const values = calendar(rows, end, 14).map(r => r[k]);
  return <Link className="tile small-stat" href={'/trends?metric=' + k + '&day=' + end}
    style={{ '--accent': 'var(--' + accent + ')' } as CSSProperties}>
    <Label icon={Icon} title={title} />
    <div className="figure">{point ? fmt(point.value) : '—'} <small>{unit}</small></div>
    <Mini values={[values]} />
    {point?.date !== day ? <span className="since">{point ? formatDate(end, true) : 'No reading yet'}</span> :
      <Delta point={point} unit={unit === '/ 100' ? 'pts' : unit} />}
  </Link>;
}

function RingCard({ rows, day, warm = false }: DayProps & { warm?: boolean }) {
  const k = warm ? 'activityScore' : 'readinessScore';
  const point = latest(rows, k), end = point?.date ?? day;
  const values = calendar(rows, end, 7).map(r => r[k]).filter((v): v is number => v != null);
  return <Link href={'/trends?metric=' + k + '&day=' + end} className={'tile gauge' + (warm ? ' warm-tile' : '')}>
    <Label icon={warm ? Flame : CircleGauge} title={warm ? 'Activity' : 'Readiness'} />
    {point && values.length ? <div className="ring-row">
      <Score score={point.value} warm={warm} />
      <div className="extra">
        <span>7-day avg</span><strong>{fmt(values.reduce((s, n) => s + n, 0) / values.length)}</strong>
        {end === day ? <Delta point={point} unit="pts" /> : <small>{formatDate(end, true)}</small>}
      </div>
    </div> : <span className="microcopy">No reading yet</span>}
  </Link>;
}

function Pressure({ rows, day }: DayProps) {
  const point = rows.findLast(r => r.systolicBp != null && r.diastolicBp != null);
  const series = point ? calendar(rows, point.date, 14) : [];
  return <Link className="tile pressure" href="/blood-pressure">
    <Label icon={HeartPulse} title="Blood pressure" />
    {point?.systolicBp != null && point.diastolicBp != null ? <>
      <div className="figure">{number(point.systolicBp)}<span className="slash">/</span>{number(point.diastolicBp)} <small>mmHg</small></div>
      <div className="microcopy">{point.date !== day ? formatDate(point.date, true) + ' · ' : ''}Daily average</div>
      <Mini values={[series.map(r => r.systolicBp), series.map(r => r.diastolicBp)]} dual />
      <div className="keys"><span>Systolic</span><span>Diastolic</span></div>
    </> : <span className="microcopy">No readings yet</span>}
  </Link>;
}

function Nutrition({ day }: { day: string }) {
  const { data } = useHealth();
  const meals = (data.meals ?? []).filter(r => r.date === day);
  const sums = totals(meals);
  return <Link className="tile nutrition" href={'/food?day=' + day}>
    <Label icon={Utensils} title="Nutrition" />
    <div className="still" aria-hidden="true">
      <Image alt="" src={produce} fill sizes="(max-width: 949px) 92vw, (max-width: 1360px) 46vw, 630px" />
    </div>
    {meals.length ? <>
      <div className="macros">{sums.map(({ key, label, total, unit, missing }) => <div key={key}>
        <span>{label}</span><strong>{total == null ? '—' : fmt(total)}
          <small>{total != null ? ' ' + unit : ''}{missing && total != null ? '*' : ''}</small>
        </strong>
      </div>)}</div>
      {sums.some(s => s.missing && s.total != null) && <small className="partial">* Some entries are missing this amount</small>}
    </> : <div className="food-empty">No meals logged · {data.source === 'database' ? 'Log food' : 'Food log'} <ChevronRight /></div>}
  </Link>;
}

function Steps({ rows, day }: DayProps) {
  const series = calendar(rows, day, 7);
  const max = Math.max(...series.map(r => r.steps ?? 0), 1);
  const total = series.at(-1)?.steps;
  return <Link href={'/trends?metric=steps&day=' + day + '&range=7'} className="tile steps">
    <Label icon={Footprints} title="Steps" />
    <div className="figure">{total == null ? '—' : fmt(total)}</div>
    <div className="microcopy">{total == null ? 'No count for this day' : 'Last 7 days'}</div>
    <div className="columns">{series.map(r => <div key={r.date}
      title={formatDate(r.date) + ' · ' + (r.steps != null ? fmt(r.steps) + ' steps' : 'No data')}>
      <div className="bar-track"><i style={{ height: 100 * (r.steps ?? 0) / max + '%' }} /></div>
      <span>{weekday(r.date).slice(0, 1)}</span>
    </div>)}</div>
  </Link>;
}

const eventIcons: Record<string, LucideIcon> = { Food: Salad, Workout: Dumbbell, Vital: HeartPulse, 'Lab panel': FlaskConical };

function ActivityList({ day }: { day: string }) {
  const { events } = useHealth();
  const seen = new Set<string>();
  const items = events.filter(e => {
    const key = e.type + e.eventAt;
    if (e.eventAt > day || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 4);
  return <article className="hos-pane recents">
    <div className="hos-between"><h2>Recent activity</h2><Link href="/timeline" className="hos-link">View all <ChevronRight /></Link></div>
    {!items.length && <p className="hos-note">No timeline entries yet.</p>}
    {items.map(e => {
      const Icon = eventIcons[e.type] ?? Activity;
      return <Link key={e.id} href={'/timeline?event=' + encodeURIComponent(e.id)} className="hos-listbutton" data-kind={e.type}>
        <span className="hos-eventicon"><Icon /></span>
        <span className="hos-eventtext">{e.title}<small>{formatDate(e.eventAt, !e.eventAt.startsWith(day.slice(0, 4)))} · {e.type}</small></span>
        <ChevronRight />
      </Link>;
    })}
  </article>;
}

export function DashboardView() {
  const { data, pins, name, events } = useHealth();
  const [selected, setDay] = useState('');
  const day = selected || data.today;
  const rows = data.metrics.filter(r => r.date <= day);
  const chartSpan = useSearchParams().get('chart') === '1y' ? 365 : 30;
  const first = name.trim().split(' ')[0];
  const groups = [...markers(data.panels).values()];
  const earliest = [data.today, data.metrics[0]?.date ?? data.today, events.at(-1)?.eventAt ?? data.today].sort()[0];
  const view = { rows, day };
  return <>
    <div className="intro">
      <h1>{day === data.today ? <>{data.greeting}{first && <>, <em>{first}</em></>}</> : 'Daily overview'}</h1>
      <div className="day-switch">
        <button onClick={() => setDay(offset(day, -1))} disabled={day <= earliest} aria-label="Previous day"><ChevronLeft /></button>
        <button className="date-label" disabled={day === data.today} onClick={() => setDay('')} title="Return to today">
          <CalendarDays />{titleDate(day)}
        </button>
        <button onClick={() => setDay(offset(day, 1))} disabled={day >= data.today} aria-label="Next day"><ChevronRight /></button>
      </div>
    </div>
    {!data.metrics.length && <div className="hos-pane hos-between">
      <span>Import your readings or add a measurement to start tracking trends.</span>
      <Link className="hos-action" href="/imports">Import data</Link>
    </div>}
    <section className="board" aria-label="Daily overview">
      <RingCard {...view} />
      <Vital {...view} k="sleepScore" title="Sleep score" Icon={Moon} accent="violet" unit="/ 100" />
      <Vital {...view} k="hrvMs" title="HRV" Icon={Activity} accent="tone" unit="ms" />
      <Vital {...view} k="restingHeartRateBpm" title="Resting heart rate" Icon={Heart} accent="rose" unit="bpm" />
      <Pressure {...view} />
      <Nutrition day={day} />
      <Steps {...view} />
      <div className="overview-chart" id="sleep-readiness">
        <SleepReadiness end={day} rows={rows} initialDays={chartSpan} key={day + '-' + chartSpan} />
      </div>
      <div className="split">
        <RingCard {...view} warm />
        <Vital {...view} k="weightLb" title="Weight" Icon={Scale} accent="sea" unit="lb" />
      </div>
      <ActivityList day={day} />
    </section>
    {pins.length > 0 && <section className="hos-pane"><h2>Pinned labs</h2>
      {pins.map(id => {
        const index = groups.findIndex(g => g[0].id === id);
        const row = groups[index]?.at(-1);
        return row && <Link className="hos-marker" key={id} href={'/labs?marker=' + index}>
          <b>{row.testName} · {row.value} {row.unit}</b><span>{formatDate(row.date, true)}</span>
        </Link>;
      })}
    </section>}
    <div className="hos-tags">
      <Link href="/blood-pressure">Blood pressure</Link><Link href="/insights">What changed</Link><Link href="/goals">My progress</Link>
      <Link href="/visit">Visit summary</Link><Link href="/imports">Import data</Link>
    </div>
  </>;
}
