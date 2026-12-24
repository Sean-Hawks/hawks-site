// Read only on the journal host. Return day totals, selected names and tree
// structure. No interval timestamps, remote ids, health payloads or notes.
import { DatabaseSync } from "node:sqlite";
import { Store, file } from "./server/db.ts";
import { unseal } from "./server/google.ts";
import { journalDay, shift } from "./src/domain.ts";
import { wakingOn, sleepMinutes } from "./src/sleep.ts";
import { durationMs, intervals } from "./src/focus.ts";
import { skillTree, skillsFor } from "./src/skills.ts";
import { chapters } from "./src/book.ts";

const approved = new Map(JSON.parse(process.argv[2] || "[]"));
const labels = new Map(Object.entries({
  game: "遊戲", anime: "動畫", film: "電影", drive: "交通", dailylog: "生活",
  build: "開發", post: "寫作", idea: "寫作", session: "音樂練習", track: "音樂",
  band: "合奏", demo: "創作", log: "運動訓練", reading: "閱讀", run: "實驗",
  grammar: "日文", phrase: "日文", practice: "競賽練習",
}));
const today = journalDay();
const start = shift(today, -6);
const db = new DatabaseSync(file, {readOnly:true});
db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=2000; BEGIN");
const store = new Store(db);
const issues = [];
function cached(type) {
  try {
    const raw = store.get(type + ".v1." + store.owner());
    if (raw) return JSON.parse(unseal(raw));
  } catch {
    issues.push(type);
  }
}
const nights = cached("sleep")?.sessions || [];
const stepDays = cached("watch")?.days || {};
const visible = `
  NOT coalesce(json_extract(data,'$.hidden'),0)
  AND NOT coalesce(json_extract(data,'$.archived'),0)
  AND NOT coalesce(json_extract(data,'$.deleted'),0)`;
const rows = db.prepare(`
  SELECT json_extract(data,'$.title') title, json_extract(data,'$.day') day,
         json_extract(data,'$.topic') topic, json_extract(data,'$.slot') slot,
         json_extract(data,'$.minutes') minutes, json_extract(data,'$.approximate') approximate,
         json_extract(data,'$.origin') origin, json_extract(data,'$.related') related,
         json_extract(data,'$.fields.專注區段') spans
  FROM items WHERE json_extract(data,'$.kind')='activity' AND ${visible}
  AND NOT coalesce(json_extract(data,'$.private'),0)
  AND json_extract(data,'$.day') BETWEEN ? AND ?
  ORDER BY day, slot`).all(start,today).map(row=>({
    ...row, kind:"activity", related:row.related ? JSON.parse(row.related):[],
    fields:{專注區段:row.spans}, minutes:row.minutes ?? undefined,
    name:approved.get(row.slot + ":" + row.title)
  }));
// CLD creates skill definitions as private settings. Read the tree only for the
// owner's local view. Do not select goals, notes or pending tasks.
const skills = process.argv[3] === "public" ? [] : db.prepare(`
  SELECT json_extract(data,'$.id') id, json_extract(data,'$.title') title,
         json_extract(data,'$.topic') topic, json_extract(data,'$.slot') slot,
         json_extract(data,'$.link') link, json_extract(data,'$.status') status
  FROM items WHERE json_extract(data,'$.kind')='settings'
  AND json_extract(data,'$.category')='topic-skill' AND ${visible}`).all()
  .map(skill=>({...skill,kind:"settings",category:"topic-skill"}));
db.exec("COMMIT");
db.close();

const days = [];
for(let index=0;index<7;index++) {
  const date = shift(start,index);
  const groups = new Map();
  const steps = stepDays[date]?.steps;
  const sleep = sleepMinutes(nights,date);
  const sessions = wakingOn(nights,date);
  const naps = sessions.filter(s=>s.nap).length;
  const metrics = {steps,sleep,naps,napOnly:naps>0 && naps===sessions.length,sessions:0};
  let focused = 0;
  for(const row of rows.filter(r=>r.day===date)) {
    const parts = intervals(row);
    if (parts.length) {
      focused += durationMs(parts);
      metrics.sessions++;
    }
    const label = row.origin==="專注" ? "專注" : labels.get(row.slot) || "其他活動";
    const name = row.name;
    const id = label + ":" + (name || "");
    const group = groups.get(id) ?? {label, name, count:0, timed:0, minutes:0, approximate:false};
    group.count++;
    if (Number.isFinite(row.minutes) && row.minutes>=0) {
      group.timed++;
      group.minutes += row.minutes;
      group.approximate ||= Boolean(row.approximate);
    }
    groups.set(id,group);
  }
  if(metrics.sessions) metrics.focusSeconds = Math.floor(focused/1000);
  if(groups.size || steps != null || sleep != null) days.push({
    date, metrics, groups:[...groups.values()].sort((a,b)=>b.minutes-a.minutes || b.count-a.count)
  });
}

// Use CLD's own parent and explicit/slot attribution rules. Each node's logs
// already include descendants. Never sum those logs again at the parent.
const detail = items=>items.map(r=>{
  const parts = intervals(r);
  return {date:r.day, minutes:r.minutes, approximate:Boolean(r.approximate),
    focusSeconds:parts.length ? Math.floor(durationMs(parts)/1000) : undefined};
});
const branches = [];
const topics = new Map(chapters([]).map(c=>[c.id,c.title]));
for (const skill of skills) if(!topics.has(skill.topic)) topics.set(skill.topic,"自訂主題");
for(const [topic,label] of topics) {
  const definitions = skillsFor(skills,topic);
  if (definitions.length) {
    const tree = skillTree(definitions,rows,today);
    const nodes = parent=>(tree.children.get(parent)||[]).map(s=>({
      name:s.title, done:s.status==="done", activity:detail(tree.logs.get(s.id)||[]),children:nodes(s.id)
    }));
    branches.push({topic,label,derived:false,nodes:nodes("")});
    continue;
  }
  // With no saved nodes, show a clearly separate activity-based view.
  const practice = rows.filter(r=>r.topic===topic && ["session","build","log","grammar","phrase","practice","reading","run","band","demo"].includes(r.slot));
  if (!practice.length) continue;
  const nodes = Array.from(Map.groupBy(practice,r=>r.name||labels.get(r.slot)), ([name,items])=>({
    name, activity:detail(items), children:[]
  }));
  branches.push({topic,label,derived:true,nodes});
}
process.stdout.write(JSON.stringify({days,branches,issues}));
