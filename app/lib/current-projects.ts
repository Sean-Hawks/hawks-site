import { projects, type Project } from "../data/projects";
import type { JournalDay } from "../types/journal";
import { groupDays } from "./journal";

const calendar:Project = {
  title:"Hawks Calendar",
  desc:"把行程、練習和生活紀錄放在一起的個人手帳。這個網站上的生活手記也來自這裡。",
  tags:[],
  link:"https://cld.hawks.tw/",
};

export function currentProjects(days:JournalDay[]) {
  const builds = groupDays(days,true).filter(w=>w.name && w.label==="開發")
    .sort((a,b)=>b.dates.at(-1)!.localeCompare(a.dates.at(-1)!));
  const cards = builds.some(w=>w.name===calendar.title) && !projects.some(p=>p.title===calendar.title)
    ? [calendar,...projects] : projects;
  return cards.map(project=>({project,log:builds.find(w=>w.name===project.title)}))
    .sort((a,b)=>(b.log?.dates.at(-1)??"").localeCompare(a.log?.dates.at(-1)??""));
}
