"use client";

import { Camera, ChevronLeft, ChevronRight, Layers, X } from "lucide-react";
import { useState, useMemo, useRef } from "react";
import { useJournalDays } from "../lib/use-published-journal";
import { weekDay } from "../lib/journal";
import { printLayers } from "../lib/print";
import { useQueryParams } from "../lib/use-query-params";
import type { JournalDay } from "../types/journal";
import { EtchingPrint } from "./Etching";
import s from "./Etching.module.css";

export function usePrintDay(days:JournalDay[]) {
  const [params,update]=useQueryParams();
  const day=days.find(d=>d.date===params.get("print")) || days.at(-1);
  return {day, select:(date:string)=>update({print:date, view:null}), photos:params.get("view")==="photos",
    toggle:(show:boolean)=>update({view:show?"photos":null})};
}

export function ReturnToPrint({days}:{days:JournalDay[]}) {
  const {toggle}=usePrintDay(days);
  return <button className={s.back} onClick={()=>toggle(false)}><Layers size={15}/>生活圖譜</button>;
}

export default function DailyPrint({days:local,canSwitch=false}:{days:JournalDay[];canSwitch?:boolean}) {
  const days = useJournalDays(local);
  const {day,select,toggle}=usePrintDay(days);
  const start=useRef<{x:number;y:number} | null>(null);
  if (!day) return null;
  const index=days.indexOf(day);
  function move(delta:number) { select(days[(index+delta+days.length)%days.length].date); }
  return <section id="daily-print" className={s.print} aria-label="生活圖譜">
    <header><div>生活圖譜 <span>DAILY PRINT</span></div>
      {canSwitch && <button onClick={()=>toggle(true)}><Camera size={14}/>照片</button>}
    </header>
    <div className={s.date}>
      {days.length>1 && <button onClick={()=>move(-1)} aria-label="前一張圖譜"><ChevronLeft size={19}/></button>}
      <time dateTime={day.date}>{day.date.replaceAll("-",".")} <small>週{weekDay(day.date)}</small></time>
      {days.length>1 && <button onClick={()=>move(1)} aria-label="後一張圖譜"><ChevronRight size={19}/></button>}
    </div>
    <div className={s.inkArea}
      onTouchStart={e=>{const t=e.touches[0]; start.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null}}
      onTouchCancel={()=>{start.current=null}}
      onTouchEnd={e=>{
        if (!start.current || days.length<2) return;
        const dx=e.changedTouches[0].clientX-start.current.x;
        const dy=e.changedTouches[0].clientY-start.current.y;
        start.current=null;
        if (Math.abs(dx)>Math.max(48,Math.abs(dy)*1.5)) move(dx<0?1:-1);
      }}>
      <Impression key={day.date} day={day}/>
    </div>
  </section>;
}

function Impression({day}:{day:JournalDay}) {
  const layers=useMemo(()=>printLayers(day),[day]);
  const [locked,setLocked]=useState(-1);
  const [hover,setHover]=useState(-1);
  const active=hover>=0?hover:locked;
  const layer=layers[active];
  return <>
    <div className={s.frame}>
      <div className={s.paper} role="img" aria-label={day.date+" "+layers.map(l=>l.label+" "+l.value).join("，")}>
        <EtchingPrint layers={layers} date={day.date} active={active}/>
      </div>
    </div>
    <div className={s.keys} aria-label="選擇圖層">
      {layers.map((l,i)=><button key={i} data-ink={l.ink} aria-pressed={locked===i} data-active={active===i}
        onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(-1)}
        onClick={()=>{setHover(-1); setLocked(locked===i?-1:i)}}>
        <span><i data-mark={!!l.marks}/>{l.label}</span><b>{l.value}</b>
      </button>)}
    </div>
    <div className={s.hint} aria-live="polite">
      {layer ? <>{layer.label} · {layer.marks?"一個圓點代表 ":"一圈代表 "}{layer.scale}
        {locked>=0 && <button aria-label="顯示全部圖層" onClick={()=>{setLocked(-1);setHover(-1)}}><X size={14}/></button>}</>
        : <><Layers size={13}/>點選圖例，分開看每一層</>}
    </div>
  </>;
}
