import { DaySeal, MeasureStrip } from "./DaySeal";
import { Check, Code2, Footprints, Piano, Sprout, Timer } from "lucide-react";
import Link from "next/link";
import { elapsed, fmt } from "../lib/journal";
import type { Branch, JournalDay, SkillNode } from "../types/journal";
import s from "./PracticeTrail.module.css";

export type Trail = { branches:Branch[]; days:JournalDay[] };

function Twig({nodes,topic,days}:{nodes:SkillNode[];topic:string;days:Trail["days"]}) {
  return <ul>{nodes.map((n,i)=><li key={i}>
    <div className={s.line}>
      <b>{topic==="studio" ? <Link href="/project/#recent">{n.name} ↗</Link> : n.name}{n.done && <Check size={14} aria-label="已完成"/>}</b>
      {n.activity.map((a,j)=>{
        const day=days.find(d=>d.date===a.date);
        const steps=day?.metrics?.steps;
        return <span key={j}>
        {day && <DaySeal day={day} size={33} link/>}
        <time dateTime={a.date}>{fmt(a.date)}</time>
        {a.focusSeconds==null && a.minutes!=null && (a.approximate?"約 ":"")+elapsed(a.minutes*60)}
        {a.focusSeconds!=null && <><Timer size={13}/>專注 {elapsed(a.focusSeconds)}</>}
        {topic==="training" && steps!=null && <span className={s.steps}><MeasureStrip steps amount={steps}/>當天 {steps.toLocaleString("zh-TW")} 步</span>}
      </span>})}
    </div>
    {n.children.length>0 && <Twig nodes={n.children} topic={topic} days={days}/>}
  </li>)}</ul>;
}

export default function PracticeTrail({trail, filter}:{trail:Trail;filter:string}) {
  const visible = trail.branches.filter(b=>filter==="全部" ||
    (filter.startsWith("音樂") && b.topic==="sound") || (filter==="專案" && b.topic==="studio") ||
    (filter==="學習" && !b.derived));
  if (!visible.length) return null;
  return <section id="recent" className={s.trail} aria-label="近期練習與製作">
    <div className={s.legend}>
      <h2>最近的練習與製作</h2>
      <span>{visible.every(b=>b.derived) ? "依近七天的活動整理" : "技能與近七天的活動"}</span>
    </div>
    <div className={s.grid}>
      {visible.map(b=>{
        const Icon=b.topic==="sound"?Piano:b.topic==="training"?Footprints:b.topic==="studio"?Code2:Sprout;
        return <article id={b.topic} key={b.topic}>
          <h3><Icon size={17}/>{b.label}{!b.derived && <small>技能樹</small>}</h3>
          <Twig nodes={b.nodes} topic={b.topic} days={trail.days}/>
        </article>;
      })}
    </div>
  </section>;
}
