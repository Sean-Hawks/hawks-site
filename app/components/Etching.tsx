"use client";

import { memo, useId, useMemo } from "react";
import type { Etching } from "../lib/print";
import s from "./Etching.module.css";

const tau = Math.PI*2;
const round=(n:number)=>Number(n.toFixed(2));

// A closed, lobed curve. A stack of rotated impressions produces the engraving.
function plate(petals:number,mini:boolean) {
  const count=petals*(mini?8:32);
  return Array.from({length:count},(_,i)=>{
    const a=tau*i/count;
    const radius=112+33*Math.cos(a*petals)+9*Math.sin(a*petals*2);
    return (i?"L":"M")+round(radius*Math.cos(a))+" "+round(radius*Math.sin(a));
  }).join("")+"Z";
}

const Layer=memo(function Layer({layer,index,total,mini,rotation}:{
  layer:Etching;index:number;total:number;mini:boolean;rotation:number
}) {
  const id="etch"+useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const shape=useMemo(()=>plate(layer.petals,mini),[layer.petals,mini]);
  const n=mini ? Math.min(10,Math.ceil(layer.turns)) : Math.ceil(layer.turns);
  const outer=1.12*Math.pow(.63,index*2/Math.max(total-1,2));
  const inner=total===1 ? 0.39 : total===2 ? 0.55 : 0.66;
  return <>
    <defs><path id={id} d={shape} pathLength={1}/></defs>
    {Array.from({length:n},(_,j)=>{
      const u=n===1?1:j/(n-1);
      const zoom=outer*(inner+(1-inner)*u);
      const angle=rotation+((index%2?-1:1)*(1-u)*335/layer.petals);
      const partial=j===n-1 && layer.turns<n;
      return <use key={j} href={"#"+id} fill="none" stroke="currentColor"
        strokeWidth={round((mini?4:1.08)/zoom)}
        strokeDasharray={partial?(layer.turns-j)+" 1":undefined}
        transform={"rotate("+round(angle)+") scale("+round(zoom)+")"}/>;
    })}
  </>;
});

export const EtchingPrint=memo(function EtchingPrint({layers,date,mini=false,active=-1}:{
  layers:Etching[];date:string;mini?:boolean;active?:number
}) {
  const total=layers.filter(l=>l.turns>0).length;
  const dots=layers.reduce((n,l)=>n+(l.marks||0),0);
  const rotation=Number(date.slice(-2))*17;
  return <svg viewBox={mini?"-174 -174 348 348":"-190 -190 380 380"}
    className={s.art} fill="none" aria-hidden="true" focusable="false">
    {!mini && <g stroke="currentColor" opacity=".44">
      <circle r="173" strokeWidth=".55"/>
      <circle r="165" strokeDasharray="1 4" strokeWidth=".65"/>
      {Array.from({length:120},(_,i)=><path key={i} d={i%10?"M0 -175v3":"M0 -181v9"} strokeWidth={i%10 ? 0.6 : 1} transform={"rotate("+i*3+")"}/>)}
      {[-1,1].flatMap(x=>[-1,1].map(y=><path key={x+"-"+y} d="M-5 0H5M0 -5V5" transform={"translate("+x*166+" "+y*166+")"} strokeWidth=".8"/>))}
    </g>}
    {layers.map((l,i)=>{
      const previous=layers.slice(0,i);
      const before=previous.reduce((n,v)=>n+(v.marks||0),0);
      return <g key={i} data-ink={l.ink} className={s.layer} opacity={active<0 || i===active?1:.09}>
        {l.marks ? Array.from({length:l.marks},(_,j)=>
          <g key={j} transform={"rotate("+((before+j)*360/dots+rotation)+") translate(0 "+(total?-164:-106)+")"}>
            <circle r={mini?13:6} fill="var(--surface)" stroke="currentColor" strokeWidth={mini?5:1}/>
            <circle r={mini?8:3.3} fill="currentColor"/>
          </g>) : l.turns>0 && <Layer layer={l} index={previous.filter(v=>v.turns>0).length} total={total}
            mini={mini} rotation={rotation+i*31}/>}
      </g>;
    })}
    {!mini && <g className={s.number} fill="currentColor" textAnchor="middle">
      <text y="9">{date.slice(-2)}</text>
    </g>}
  </svg>;
});
