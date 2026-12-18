'use client';

import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, CircleGauge, Maximize2, Minimize2, Moon} from 'lucide-react';
import {formatDate, type Reading} from '../lib/health';
import {dailyScores, period, scoreKeys, scoreScale, scoreSeries, type ScoreKey, type ScoreGroup, type Span} from '../lib/score-series';

const spans:Span[] = [7,30,90,365];
const labels = { sleepScore:'Sleep', readinessScore:'Readiness' };
const dateLabel=(g:ScoreGroup,monthly:boolean,edge:boolean) => {
  if(!monthly) return formatDate(g.start);
  const m=new Date(g.start).toLocaleDateString('en-US',{month:'short',timeZone:'UTC'});
  return m+(edge?' ’'+g.start.slice(2,4):'');
};
const valueLabel=(n:number|null,averaged:boolean)=>n==null?'—':averaged?n.toFixed(1):String(n);

function ScorePanel({metric,points,idx,scale,width,height,monthly,averaged,last,select,hover}:{
  metric:ScoreKey;points:ScoreGroup[];idx:number;scale:number[];width:number;height:number;monthly:boolean;
  averaged:boolean;last:boolean;select:(i:number)=>void;hover:(i:number)=>void;
}){
  const id=useId(), Icon=metric==='sleepScore'?Moon:CircleGauge;
  const active=points[idx][metric];
  const top=11, floor=height-11, left=34, right=Math.max(width-12,36);
  const count=points.length;
  const x=(i:number)=>count===1?(right+left)/2:left+(right-left)*i/(count-1);
  const y=(v:number)=>floor-(v-scale[0])*(floor-top)/(scale[2]-scale[0]);
  const values=points.map(g=>g[metric].value);
  let stroke='',fill='';
  values.forEach((v,i)=>{
    if(v==null)return;
    const xy=x(i)+','+y(v);
    if(values[i-1]==null){stroke+='M'+xy;fill+='M'+x(i)+','+(floor+3)+'L'+xy}
    else {stroke+='L'+xy;fill+='L'+xy}
    if(values[i+1]==null)fill+='L'+x(i)+','+(floor+3)+'Z';
  });
  // Prefer even quarter or month spacing, and leave room for the full date at both ends.
  const bigLabels=width>=600;
  const tickChoices=monthly?[13,7,5,4,3,2,1]:[9,7,5,4,3,2,1];
  const tickIndices=tickChoices.filter(n=>n<=count).map(n=>Array.from({length:n},(_,i)=>
    n===1?0:Math.round((count-1)*i/(n-1)))).find(indices=>indices.every((index,j)=>{
      if(j===0)return true;
      const edge=j===1||j===indices.length-1;
      const space=monthly?(edge?74:56):(edge?86:68);
      return x(index)-x(indices[j-1])>=space*(bigLabels?1.1:1);
    }))??[0];
  const controls=points[idx];
  const pointValue=valueLabel(active.value,averaged);
  return <div className={'score-panel '+metric}>
    <div className="score-label">
      <span><Icon/>{labels[metric]}</span>
      <strong>{pointValue}</strong>
      {averaged&&<small>{active.count} {active.count===1?'day':'days'}</small>}
    </div>
    <div className="score-plot">
      <svg width="100%" height={height+(last?26:0)} aria-hidden="true">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--series)" stopOpacity=".27"/>
          <stop offset="1" stopColor="var(--series)" stopOpacity=".02"/>
        </linearGradient></defs>
        {scale.map(v=><g key={v}>
          <path d={'M'+left+' '+y(v)+'H'+right} stroke="var(--grid)" strokeDasharray={v===scale[1]?'3 4':undefined}/>
          <text x={left-9} y={y(v)+4.5} textAnchor="end">{v}</text>
        </g>)}
        {last&&tickIndices.map(i=><text key={i} x={x(i)} y={height+15}
          textAnchor={count===1?'middle':i===0?'start':i===count-1?'end':'middle'}>
            {dateLabel(points[i],monthly,i===0||i===count-1)}
        </text>)}
        <path d={fill} fill={'url(#'+id+')'}/>
        <path d={stroke} className="trace" fill="none" stroke="var(--series)" strokeWidth={width>600?3.5:2.75}
          strokeLinejoin="round" strokeLinecap="round"/>
        {values.map((v,i)=>v!=null&&(count<=14||width>660||values[i-1]==null&&values[i+1]==null)&&
          <circle key={i} cx={x(i)} cy={y(v)} r={width>600?4:3.25} fill="var(--series)" stroke="var(--paper)" strokeWidth="1.2"/>)}
        <path d={'M'+x(idx)+' '+(top-6)+'V'+(floor+6)} stroke="var(--soft)" strokeDasharray="3,3" strokeWidth="1.5"/>
        {active.value!=null&&<g>
          <circle cx={x(idx)} cy={y(active.value)} r="10" fill="var(--series)" fillOpacity=".18"/>
          <circle cx={x(idx)} cy={y(active.value)} r="5.5" fill="var(--paper)" stroke="var(--series)" strokeWidth="3"/>
        </g>}
      </svg>
      {values.every(v=>v==null)&&<span className="no-scores">No readings</span>}
      <input type="range" min={0} max={count-1} value={idx} step="1" disabled={count===1}
        aria-label={'Explore '+labels[metric]+' scores'} aria-valuetext={period(controls)+' · '+(active.value==null?'No reading':pointValue)}
        style={{height,left:left-8,width:right-left+16}} onChange={e=>select(e.currentTarget.valueAsNumber)}
        onPointerMove={e=>{
          if(e.pointerType!=='mouse'||e.buttons||count===1)return;
          const bounds=e.currentTarget.getBoundingClientRect();
          const p=(e.clientX-bounds.left-8)/Math.max(1,bounds.width-16);
          hover(Math.min(count-1,Math.max(0,Math.round(p*(count-1)))));
        }}/>
    </div>
  </div>
}

type Props={rows:Reading[];end:string;initialDays?:Span};
export function SleepReadiness({rows,end,initialDays=30}:Props){
  const [span,setSpan]=useState<Span>(initialDays);
  const [position,setPosition]=useState<number|null>(null);
  const [detail,setDetail]=useState<number|null>(null);
  const [expanded,setExpanded]=useState(false);
  const hold=useRef(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const card=useRef<HTMLElement>(null);
  const [width,setWidth]=useState(320);
  const overview=useMemo(()=>scoreSeries(rows,end,span),[rows,end,span]);
  const points=useMemo(()=>detail==null?overview:dailyScores(overview[detail]),[overview,detail]);
  const scale=useMemo(()=>scoreScale(points),[points]);
  const idx=Math.min(position??points.length-1,points.length-1);
  const current=points[idx];
  const averaged=detail==null&&span>30,monthly=averaged&&span===365;
  const grouping=monthly?'Monthly averages':averaged?'Weekly averages':'Daily scores';
  const height=expanded?(width>=600?172:120):94;
  const tag=span===365?'1Y':span+'D';
  const summary=scoreKeys.map(k=>labels[k]+' '+valueLabel(current[k].value,averaged)).join(', ');

  useEffect(()=>{
    const d=dialog.current;
    if(!d)return;
    if(expanded&&!d.open)d.showModal();
    if(!expanded&&d.open)d.close();
    const root=expanded?d:card.current;
    const plot=root?.querySelector('.score-plot');
    if(!plot)return;
    const obs=new ResizeObserver(([entry])=>{if(entry.contentRect.width>0)setWidth(entry.contentRect.width)});
    obs.observe(plot);
    return ()=>obs.disconnect();
  },[expanded]);

  // Keep both charts on the selected date until the pointer leaves the pair.
  function lockSelection() { hold.current = true; }
  function hover(i: number) { if (!hold.current) setPosition(i); }

  function changeRange(n:Span){hold.current=false;setSpan(n);setDetail(null);setPosition(null)}
  function zoom(){hold.current=false;setDetail(idx);setPosition(null)}
  function back(){hold.current=false;setPosition(detail);setDetail(null)}
  function view(large:boolean){
    return <>
      <div className="score-top">
        <h2>Sleep &amp; readiness</h2>
        <div className="hos-ranges" role="group" aria-label="Time range">
          {spans.map(n=><button key={n} aria-pressed={span===n} aria-label={n+' days'} onClick={()=>changeRange(n)}>
            {n===365?'1Y':n+'D'}</button>)}
        </div>
        <button type="button" className="enlarge" aria-label={large?'Close expanded chart':'Expand chart'}
          title={large?'Close expanded chart':'Expand chart'} onClick={()=>setExpanded(!large)}>
          {large?<Minimize2/>:<Maximize2/>}
        </button>
      </div>
      <div className="score-mode">
        <span>{grouping}</span>
        {detail!=null?<button onClick={back}><ArrowLeft/>Back to {tag}</button>:
          <span>Out of 100</span>}
      </div>
      <div className="score-charts" onPointerDown={lockSelection} onKeyDown={lockSelection}
        onMouseLeave={() => { hold.current = false; }}>
      {scoreKeys.map((metric,i)=><ScorePanel key={metric} metric={metric} points={points}
         idx={idx} hover={hover} select={setPosition} scale={scale} width={!large&&expanded?320:width} height={!large&&expanded?94:height}
         monthly={monthly} last={i===1} averaged={averaged}/>)}
      </div>
      <div className="score-foot">
        <div className="score-date">
          <button aria-label="Previous period" onClick={()=>setPosition(idx-1)} disabled={idx===0}><ChevronLeft/></button>
          <div aria-live="polite" aria-atomic="true">{period(current)}<span className="hos-reader"> {summary}</span></div>
          <button aria-label="Next period" onClick={()=>setPosition(idx+1)} disabled={idx===points.length-1}><ChevronRight/></button>
        </div>
        {averaged&&<button className="scores-detail" onClick={zoom}>View days <ArrowRight/></button>}
      </div>
    </>;
  }
  return <article ref={card} className="hos-pane scores" aria-label="Sleep and readiness trends">
    <div className="score-inline" aria-hidden={expanded||undefined}>{view(false)}</div>
    <dialog ref={dialog} onCancel={()=>setExpanded(false)} onClick={e=>{if(e.target===e.currentTarget)setExpanded(false)}} aria-label="Expanded sleep and readiness trends">
      {expanded&&<div className="score-full">{view(true)}</div>}
    </dialog>
  </article>
}
