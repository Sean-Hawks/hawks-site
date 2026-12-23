"use client";

import { usePrintDay } from "./DailyPrint";
import { EtchingPrint } from "./Etching";
import { printLayers, printLink } from "../lib/print";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { fmt, weekDay } from "../lib/journal";
import type { Talk } from "../types";
import type { JournalDay } from "../types/journal";
import { DayActivities, Measures } from "./JournalDetails";
import s from "./JournalDetails.module.css";

export default function ProfileDays({days,talks}:{days:JournalDay[];talks:Pick<Talk,"date"|"id"|"title">[]}) {
  const {day,select}=usePrintDay(days);
  if (!day) return null;
  return <section className={s.profile} aria-label="最近幾天的生活">
    <div className={s.caption}>生活手記 · {fmt(day.date)}
      <span className={s.links}>
        <Link href={printLink(day.date)}>看圖譜 ↓</Link>
        <Link href="/now/">全部 <ArrowUpRight size={12}/></Link>
      </span>
    </div>
    <div className={s.dates}>
      {days.map(d=><button key={d.date} aria-pressed={day===d}
        aria-label={fmt(d.date)+" 週"+weekDay(d.date)} onClick={()=>select(d.date)}>
        <EtchingPrint mini date={d.date} layers={printLayers(d)}/>{d.date.slice(8)}
      </button>)}
    </div>
    <div className={s.detail} aria-live="polite">
      <span className="sr-only">{fmt(day.date)}</span>
      <Measures day={day}/><DayActivities day={day}/>
      {talks.filter(t=>t.date===day.date).map(t=><Link key={t.id} className={s.noteLink} href={"/talk/"+t.id+"/"}>{t.title} ↗</Link>)}
      {!day.groups.some(g=>g.name || g.timed) && !!day.groups.length && <span>{day.groups.map(g=>g.label).join("、")}</span>}
    </div>
  </section>;
}
