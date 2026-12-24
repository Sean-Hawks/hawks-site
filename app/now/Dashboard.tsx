"use client";

import InkTitle from "../impressions/InkTitle";
import type { journalNote } from "./journal-note";
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";

import { ArrowUpRight, BookOpen, CalendarDays, Check, Code2, Dumbbell, Gamepad2, MapPin, Piano, Plus, Tv, type LucideIcon } from "lucide-react";
import { Life, Skills } from "./Life";
import type { JournalDay, Snapshot } from "../types/journal";
import { usePublishedJournal } from "../lib/use-published-journal";
import { bookLink, related, type Book, duration, fmt, groupDays, totals, weekDay, type Work } from "../lib/journal";
import { useQueryParams } from "../lib/use-query-params";
import s from "./now.module.css";

type EntryLink = {label:string; name?:string; href:string};
type Props = { initial: Snapshot; library: Pick<Book, "slug" | "category" | "title">[]; posts: ReturnType<typeof journalNote>[] };
const topics: Record<string, {icon:LucideIcon; verb:string; color:number}> = {
  "遊戲": {icon:Gamepad2,verb:"最近在玩",color:0},
  "音樂練習": {icon:Piano,verb:"最近在練",color:2},
  "運動訓練": {icon:Dumbbell,verb:"運動",color:1},
  "動畫": {icon:Tv,verb:"最近在看",color:3},
  "開發": {icon:Code2,verb:"最近在做",color:4},
  "生活": {icon:BookOpen,verb:"生活",color:5},
  "交通": {icon:MapPin,verb:"交通",color:6},
};
const topic = (label:string) => topics[label] ?? {icon:CalendarDays, verb:label, color:6};
const color = (label:string) => "var(--tone" + topic(label).color + ")";
const dateHeading = (date:string) => fmt(date) + " 週" + weekDay(date);
const valued = (w:Work, byCount:boolean) => byCount ? w.count : w.minutes;

function Breakdown({days}:{days:JournalDay[]}) {
  const [countMode, setCountMode] = useState(false);
  const all = totals(days.flatMap(d => d.groups));
  if (!all.count) return <section className={s.panel}><h2>活動分布</h2><p className={s.foot}>當天沒有手帳活動。</p></section>;
  const byCount = countMode || !all.minutes;
  const list = groupDays(days).filter(w=>valued(w,byCount)>0).sort((a,b)=>valued(b,byCount)-valued(a,byCount));
  const divisor = byCount ? all.count : all.minutes;
  const amount = byCount ? String(all.count) : Math.floor(all.minutes/60) + ":" + String(all.minutes%60).padStart(2,"0");
  return <section className={s.panel}>
    <div className={s.panelHead}><h2>活動分布</h2>
      <div className={s.toggle}>
        <button type="button" aria-pressed={!byCount} disabled={!all.minutes} onClick={()=>setCountMode(false)}>時長</button>
        <button type="button" aria-pressed={byCount} onClick={()=>setCountMode(true)}>筆數</button>
      </div>
    </div>
    <div className={s.graph}>
      <div className={s.ring} data-wide={amount.length>2}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {list.map((w,i)=>{
            const start=list.slice(0,i).reduce((a,b)=>a+valued(b,byCount),0)*100/divisor;
            const size=valued(w,byCount)*100/divisor;
            const gap=list.length===1?0:Math.min(1,size/5);
            return <circle key={w.label} cx="60" cy="60" r="51" pathLength="100" fill="none" stroke={color(w.label)}
              strokeWidth="10" strokeDasharray={`${size-gap} ${100-size+gap}`} strokeDashoffset={-start-gap/2} transform="rotate(-90 60 60)"/>;
          })}
          <circle cx="60" cy="60" r="51" pathLength="120" fill="none" stroke="var(--paper)" strokeWidth="11" strokeDasharray=".18 .82"/>
          <circle cx="60" cy="60" r="59" pathLength="60" fill="none" stroke="var(--soft)" strokeWidth="2" strokeDasharray=".09 .91"/>
        </svg>
        <div><small>{byCount ? "共記下" : all.approximate ? "已記時・約" : "已記時"}</small>
          <strong>{amount}</strong><span>{byCount ? "筆活動" : "小時：分鐘"}</span></div>
      </div>
      <ul className={s.legend}>
        {list.map(w => <li key={w.label}><i style={{background:color(w.label)}}/>{w.label}
          <b>{byCount ? w.count + " 筆" : duration(w)}</b></li>)}
      </ul>
    </div>
    <p className={s.foot}>{byCount ? `共 ${list.length} 類活動，包含未計時的紀錄。`:
      all.count > all.timed ? `共 ${all.count} 筆活動，${all.count-all.timed} 筆未計時，未納入時長。` : `${all.timed} 筆活動均有記錄時長。`}
    </p>
  </section>;
}

function Calendar({days, selected, choose}:{days:JournalDay[];selected:string;choose:(date:string)=>void}) {
  const groups=groupDays(days);
  return <section className={s.panel}>
    <div className={s.panelHead}><h2>每天做了什麼</h2><span>{days.length} 天 · {totals(days.flatMap(d=>d.groups)).count} 筆</span></div>
    <div className={s.heat}>
      <div className={s.axis}><span>活動</span>{groups.map(group=>{
        const Icon=topic(group.label).icon;
        return <span key={group.label}><Icon size={14}/>{group.label}</span>;
      })}</div>
      {days.map(d=>{
        const values=groups.map(g=>totals(d.groups.filter(entry=>entry.label===g.label)).count);
        return <button key={d.date} type="button" aria-label={dateHeading(d.date)+"，"+d.groups.map(g=>g.label+" "+g.count+" 筆").join("、")}
          onClick={()=>choose(selected===d.date?"":d.date)} aria-pressed={selected===d.date}>
          <span>{fmt(d.date)}</span>
          {values.map((v,i)=><i key={groups[i].label} style={v ? { "--tile":color(groups[i].label) } as CSSProperties : undefined}>{v ? v>1?v:<Check size={13} strokeWidth={3}/> : null}</i>)}
        </button>;
      })}
    </div>
    <p className={s.foot}>色格代表當天有紀錄，點日期可查看那一天。</p>
  </section>;
}

function Activities({works, links, single}: {works:Work[]; links:EntryLink[]; single:boolean}) {
  return <ul className={s.activities} aria-label="手帳活動">
    {works.map(work=>{
      const link=links.find(item=>item.label===work.label && item.name===work.name);
      const {verb}=topic(work.label);
      return <li key={work.label+":"+work.name}>
        <small>{!single && work.name ? verb : work.label}</small>
        <b>{link ? <Link href={link.href}>{work.name} <ArrowUpRight size={15}/></Link> : work.name}</b>
        <span>{work.timed ? duration(work,true) : single ? "未計時" : work.dates.map(fmt).join(" · ")}
          {work.timed>0 && work.timed<work.count && <small>另有 {work.count-work.timed} 筆未計時</small>}
        </span>
      </li>;
    })}
  </ul>;
}

export default function Dashboard({initial, library, posts}:Props) {
  const local = !!(initial.days.length || initial.branches.length);
  const published = usePublishedJournal(!local);
  const journal = local ? initial : published;
  const ready = !!journal;
  const [params,update]=useQueryParams();
  // The journal streams in after the browser attempts its initial fragment jump.
  useEffect(() => {
    if (ready && window.location.hash === "#journal" && window.scrollY === 0) {
      document.getElementById("journal")?.scrollIntoView({ behavior: "instant" });
    }
  }, [ready]);
  if (!journal) return <p className={s.foot} role="status">
    {journal === null ? "手帳暫時無法讀取。" : "正在讀取手帳…"}
  </p>;
  const {days, branches, issues} = journal;
  const choose=(date:string)=>update({day:date||null});
  const current=days.find(d=>d.date===params.get("day"));
  const active=current?[current]:days;
  const works=groupDays(active,true);
  const links = works.flatMap(work => {
    const match = related(work, library);
    if (!match || match.series) return [];
    return [{label: work.label, name: work.name, href: bookLink(match.matches[0])}];
  });
  const named=works.filter(w=>w.name && !w.label.includes(w.name));
  const notes=posts.filter(p=>active.some(d=>d.date===p.date));
  const all=totals(active.flatMap(d=>d.groups));
  const hasSkills = branches.some(b=>!b.derived);
  if (!days.length && !branches.length) return null;
  return <section className={s.journal} id="journal" aria-label="生活手帳">
    <div className={s.heading}>
      <h2><InkTitle>Journal</InkTitle> <small>生活手帳</small></h2>
      {days.length>1 && <nav className={s.dates} aria-label="手帳日期">
        <button aria-pressed={!current} onClick={()=>choose("")}>全部</button>
        {days.map(day=><button key={day.date} aria-pressed={day===current} onClick={()=>choose(day.date)}>{fmt(day.date)} <small>週{weekDay(day.date)}</small></button>)}
      </nav>}
    </div>
    {days.length>0 && <div id="connections" className={s.spread} aria-live="polite">
      <div className={s.entry}>
        {notes.map(post=><Link className={s.note} key={post.id} href={`/talk/${post.id}/`}>
          <time dateTime={post.date}>{fmt(post.date)}　TALK</time>
          <span>{post.title} <ArrowUpRight aria-hidden size={18}/></span>
        </Link>)}
        {!notes.length && <time className={s.date} dateTime={active[active.length-1].date}>
          {current || active.length===1 ? dateHeading(active[0].date) : fmt(active[0].date)+" — "+fmt(active[active.length-1].date)}
        </time>}
        <Life days={days} current={current} issues={issues}/>
      </div>
      {!!works.length && <Activities works={named.length ? named : works} links={links} single={active.length===1}/>}
    </div>}
    {all.count>0 && <details className={s.drawer}>
      <summary>活動明細 <small>{all.count} 筆{all.timed>0 && "　·　"+duration(all,true)}</small><Plus aria-hidden size={19}/></summary>
      <div className={s.board}>
        <Breakdown days={active}/>
        <Calendar days={days} selected={current?.date||""} choose={choose}/>
      </div>
      <p className={s.foot}>手帳與專注以台北時間早上六點換日，步數依日曆日，睡眠依醒來日期。</p>
    </details>}
    {branches.length>0 && <details id="skills" className={s.drawer}>
      <summary>{hasSkills ? "技能樹" : "練習紀錄"} <small>{branches.map(b=>b.label).join("　/　")}</small><Plus aria-hidden size={19}/></summary>
      <Skills branches={branches} selected={current?.date} choose={choose}/>
    </details>}
  </section>;
}
