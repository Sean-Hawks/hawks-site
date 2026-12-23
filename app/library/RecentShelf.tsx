import Develop from "../impressions/Develop";
import { DaySeal, MeasureStrip } from "../components/DaySeal";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Gamepad2, Tv } from "lucide-react";
import type { LibraryItem } from "../data/library";
import type { JournalDay } from "../types/journal";
import { bookLink, duration, fmt, groupDays, related } from "../lib/journal";
import s from "./recent.module.css";

const categories:Record<string,string> = {遊戲:"game",動畫:"anime",電影:"movie"};

export default function RecentShelf({days,items}:{days:JournalDay[];items:LibraryItem[]}) {
  const works=groupDays(days,true).filter(w=>w.name && categories[w.label])
    .sort((a,b)=>b.dates.at(-1)!.localeCompare(a.dates.at(-1)!));
  if (!works.length) return null;
  return <div className={s.shelf} id="recent">
    {works.map((w,index)=>{
      const match = related(w,items);
      const game = w.label==="遊戲";
      const Icon = game ? Gamepad2 : Tv;
      const category=categories[w.label];
      const direct=match && !match.series ? match.matches[0] : undefined;
      return <article key={w.label+w.name} id={works.findIndex(v=>v.label===w.label)===index?"recent-"+category:undefined}>
        {direct?.image.src && <Link href={bookLink(direct)} className={s.cover}><Image src={direct.image.src} alt={direct.title} width={112} height={148}/><Develop /></Link>}
        <div className={s.content}>
          <div className={s.label}><Icon size={16}/>{game?"最近在玩":"最近在看"}
            {w.dates.map(date=><span key={date}>
              <DaySeal day={days.find(d=>d.date===date)!} size={35} link/>
              <time dateTime={date}>{fmt(date)}</time>
            </span>)}
          </div>
          <h3>{direct ? <Link href={bookLink(direct)}>{w.name} <ArrowUpRight size={17}/></Link> : w.name}</h3>
          {w.timed>0 && <div className={s.sessions}>
            <strong>{duration(w)}</strong>
            {w.dates.length>1 && w.dates.map(date=>{
              const row=days.find(d=>d.date===date)!.groups.find(g=>g.name===w.name && g.label===w.label)!;
              return <span key={date}>{fmt(date)} <MeasureStrip amount={row.minutes}/> {duration(row,true)}</span>;
            })}
          </div>}
          {direct && <p>{direct.rating!=null && <b>{direct.rating} / 10　</b>}{direct.note}</p>}
          {match?.series && <div className={s.series}>同系列收藏
            {match.matches.map(item=><Link key={item.slug} href={bookLink(item)}>
              {item.image.src && <Image src={item.image.src} width={24} height={32} alt=""/>}
              {item.title.replace(w.name!.split(" ")[0]+" ","")}
            </Link>)}
          </div>}
        </div>
      </article>;
    })}
  </div>;
}
