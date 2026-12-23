import { Check, Code2, Dumbbell, Footprints, GitBranch, MoonStar, Piano, Sprout, Timer } from "lucide-react";
import type { CSSProperties } from "react";
import { elapsed, fmt } from "../lib/journal";
import type { Branch, JournalDay, SkillNode } from "../types/journal";
import s from "./life.module.css";

type Choose = (date:string) => void;
type LifeProps = { days:JournalDay[]; current?:JournalDay; issues:string[] };

export function Life({days, current, issues}:LifeProps) {
  const active = current ? [current] : days;
  const walks = active.filter(d=>d.metrics?.steps != null);
  const rests = active.filter(d=>d.metrics?.sleep != null);
  const napsOnly = rests.every(d=>d.metrics?.napOnly);
  const seconds = active.reduce((n,d)=>n+(d.metrics?.focusSeconds ?? 0),0);
  const minutes = rests.reduce((n,d)=>n+(d.metrics?.sleep ?? 0),0);
  const steps = walks.reduce((n,d)=>n+(d.metrics?.steps ?? 0),0);
  if (!walks.length && !rests.length && !seconds && !issues.length) return null;
  return <ul id="life" className={s.life} aria-label="生活紀錄">
    {walks.length>0 && <li><Footprints size={15}/>{!current && days.length>1 && walks.length+" 天 "}{steps.toLocaleString("zh-TW")} 步</li>}
    {rests.length>0 && <li><MoonStar size={15}/>{!current && days.length>1 && (rests.length>1 ? rests.length+" 天 " : fmt(rests[0].date)+" ")}{napsOnly?"小睡":"睡眠"} {elapsed(minutes*60)}{!napsOnly && rests.some(d=>d.metrics?.naps) && "（含小睡）"}</li>}
    {seconds>0 && <li><Timer size={15}/>專注 {elapsed(seconds)}</li>}
    {issues.includes("sleep") && <li>睡眠暫時無法讀取</li>}
    {issues.includes("watch") && <li>步數暫時無法讀取</li>}
  </ul>;
}

function Nodes({nodes,selected,choose}:{nodes:SkillNode[];selected?:string;choose:Choose}) {
  return <ul className={s.nodes}>{nodes.map((node,index)=>{
    const dates = [...new Set(node.activity.map(a=>a.date))].sort();
    const active = !selected || dates.includes(selected);
    return <li key={index}>
      <div className={s.leaf} data-active={active}>
        <b>{node.name}{node.done && <Check aria-label="已完成" size={16}/>}</b>
        <div className={s.logs}>
          {!dates.length && <small>近七天沒有練習</small>}
          {dates.map(date=>{
            const logs = node.activity.filter(a=>a.date===date);
            const timed = logs.filter(a=>a.minutes!=null);
            const minutes = timed.reduce((sum,a)=>sum+a.minutes!,0);
            return <button key={date} aria-pressed={selected===date} onClick={()=>choose(date===selected?"":date)}>
              <time dateTime={date}>{fmt(date)}</time>
              {timed.length ? (timed.some(a=>a.approximate)?"約 ":"")+elapsed(minutes*60) : "未計時"}
              {timed.length>0 && timed.length<logs.length && " · 另有未計時"}
            </button>;
          })}
        </div>
      </div>
      {node.children.length>0 && <Nodes nodes={node.children} selected={selected} choose={choose}/>}
    </li>;
  })}</ul>;
}

const themes = {sound:[Piano,2], training:[Dumbbell,1], studio:[Code2,4]} as const;

export function Skills({branches,selected,choose}:{branches:Branch[];selected?:string;choose:Choose}) {
  const derived = branches.filter(b=>b.derived).length;
  const onlyPreview = derived>0 && derived===branches.length;
  return <section className={s.skills}>
    {selected && <div className={s.heading}><div><a href="#journal">{fmt(selected)} · 當日手帳 ↑</a><button onClick={()=>choose("")}>看全部日期 ↩</button></div></div>}
    <p>{onlyPreview ? "依近七天的手帳整理。" :
      branches.length ? "點日期可對照當天的紀錄。上層技能包含子項目的練習。" : "近期還沒有技能或練習紀錄。"}</p>
    {branches.length>0 && <div className={s.tree}>
      <div className={s.root}><Sprout size={24}/>{onlyPreview?"近期練習":"我的技能"}</div>
      <ul className={s.trunk}>{branches.map(branch=>{
        const [Icon,tone] = themes[branch.topic as keyof typeof themes] ?? [GitBranch,5];
        return <li key={branch.topic} style={{"--branch":"var(--tone"+tone+")"} as CSSProperties}>
          <div className={s.branch}><Icon size={19}/>{branch.label}{branch.derived && !onlyPreview && <small>活動推估</small>}</div>
          <Nodes nodes={branch.nodes} selected={selected} choose={choose}/>
        </li>;
      })}</ul>
    </div>}
  </section>;
}
