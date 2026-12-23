import Link from "next/link";
import { DaySeal } from "./DaySeal";
import { ArrowUpRight, Footprints, MoonStar, Timer } from "lucide-react";
import type { JournalDay } from "../types/journal";
import { duration, elapsed, fmt, groupDays, range, type Work } from "../lib/journal";
import s from "./JournalDetails.module.css";

const destinations:Record<string,string> = {
  開發:"/project/#recent", 音樂練習:"/timeline/?focus=music#recent", 運動訓練:"/timeline/#training",
  遊戲:"/library/#recent-game", 動畫:"/library/#recent-anime", 電影:"/library/#recent-movie",
};

function Mention({work}:{work:Work}) {
  const href = destinations[work.label];
  const title = ["遊戲","動畫","電影"].includes(work.label) ? "《"+work.name+"》" : work.name;
  return href ? <Link href={href}>{title}</Link> : <>{title}</>;
}

export function RecentLines({days}:{days:JournalDay[]}) {
  const works = groupDays(days,true).filter(w=>w.name)
    .sort((a,b)=>b.dates.at(-1)!.localeCompare(a.dates.at(-1)!));
  const latest = (label:string)=>works.find(w=>w.label===label);
  const project = latest("開發"), music = latest("音樂練習");
  const game = latest("遊戲"), show = latest("動畫") ?? latest("電影");
  if (!(project || music || game || show)) return null;
  return <div id="now" className={s.prose}>
    <div className={s.caption}>這幾天 <span>{range(days)}</span></div>
    <p>
      {project && <>在做 <Mention work={project}/></>}
      {music && <>{project && "，也"}練了{music.timed ? " "+duration(music)+"的" : ""}<Mention work={music}/></>}
      {(project || music) && "。"}
      {show && <>看了<Mention work={show}/></>}
      {game && <>{show && "，還"}玩了<Mention work={game}/></>}
      {(show || game) && "。"}
    </p>
  </div>;
}

export function Measures({day}:{day:JournalDay}) {
  const m = day.metrics;
  if (!m || (m.steps==null && m.sleep==null && m.focusSeconds==null)) return null;
  return <span className={s.measures}>
    {m.steps!=null && <span><Footprints size={14}/>{m.steps.toLocaleString("zh-TW")} 步</span>}
    {m.sleep!=null && <span><MoonStar size={14}/>{m.napOnly?"小睡":"睡眠"} {elapsed(m.sleep*60)}</span>}
    {m.focusSeconds!=null && <span><Timer size={14}/>專注 {elapsed(m.focusSeconds)}</span>}
  </span>;
}

export function DayActivities({day}:{day:JournalDay}) {
  const works = groupDays([day],true).filter(w=>w.label!=="專注" && (w.name || w.timed));
  return <span className={s.activities}>
    {works.map(w=><span key={w.label+":"+w.name}>
      {w.name ? <Mention work={w}/> : w.label}
      {w.timed>0 && <span> {duration(w)}</span>}
    </span>)}
  </span>;
}

export function MarginNote({day}:{day?:JournalDay}) {
  if (!day) return null;
  const activity = day.groups.find(g=>g.name && g.timed && g.label!=="專注");
  if (!activity && day.metrics?.steps==null && day.metrics?.sleep==null && !day.metrics?.sessions) return null;
  return <span className={s.margin}>
    <DaySeal day={day} size={31}/><span>同一天</span>
    {activity && <span>{activity.name} {duration(activity)}</span>}
    <Measures day={day}/>
  </span>;
}

export function DayNote({day}:{day:JournalDay}) {
  if (!day.groups.some(g=>g.name || g.timed) && day.metrics?.steps==null && day.metrics?.sleep==null && !day.metrics?.sessions) return null;
  return <aside className={s.aside} aria-label="同日手帳">
    <DaySeal day={day} size={74} link/>
    <div>
      <span className={s.caption}>這一天 <time>{fmt(day.date)}</time></span>
      <Measures day={day}/><DayActivities day={day}/>
    </div>
  </aside>;
}

export function PracticeLinks({days}:{days:JournalDay[]}) {
  const works = groupDays(days,true).filter(w=>w.name && ["運動訓練","音樂練習","開發"].includes(w.label));
  if (!works.length) return null;
  return <div className={s.practiceLinks}>
    <Link href="/timeline/#recent">最近的練習與製作 <ArrowUpRight size={14}/></Link>
    {works.map(w=><span key={w.label+w.name}><Mention work={w}/>{w.timed>0 && " · "+duration(w)}</span>)}
  </div>;
}
