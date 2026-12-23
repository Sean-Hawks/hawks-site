import Link from "next/link";
import { fmt } from "../lib/journal";
import { printLayers, printLink } from "../lib/print";
import type { JournalDay } from "../types/journal";
import { EtchingPrint } from "./Etching";
import s from "./Etching.module.css";

// A miniature identifies the day. The full print has a separate, exact scale.
export function DaySeal({day,size=44,link=false}:{day:JournalDay;size?:number;link?:boolean}) {
  const label=fmt(day.date)+" 的生活圖譜";
  const image=<EtchingPrint mini date={day.date} layers={printLayers(day)}/>;
  return link
    ? <Link href={printLink(day.date)} title={label} aria-label={label} className={s.seal} style={{width:size}}>{image}</Link>
    : <span className={s.seal} style={{width:size}} aria-hidden="true">{image}</span>;
}

// A short strip of engraved chevrons. Fractional units fill the last mark.
export function MeasureStrip({amount,steps=false}:{amount:number;steps?:boolean}) {
  if (amount<=0) return null;
  const base=steps?500:30;
  const unit=base*Math.max(1,Math.ceil(amount/(base*20)));
  const value=amount/unit;
  const label="每格 "+unit+(steps?" 步":" 分鐘");
  return <span className={s.strip} title={label} aria-label={label} role="img">
    <svg width={Math.ceil(value)*6+1} height="16" aria-hidden="true" className={s.art}>
      <g data-ink={steps?"jade":"gold"} fill="currentColor">
        {Array.from({length:Math.ceil(value)},(_,i)=>
          <path key={i} d="M0 0L4 -2V-11L0 -9Z" transform={"translate("+(i*6+1)+" "+(i%2?12:15)+") scale(1 "+Math.min(1,value-i)+")"}/>)}
      </g>
    </svg>
  </span>;
}
