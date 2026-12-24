// Rebuild the public shape field by field. Never store arbitrary CLD records.
function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error();
  return n;
}
const optional = n => n == null ? undefined : count(n);
function text(s) {
  if (typeof s !== "string" || !s.trim() || Array.from(s).length > 120) throw Error();
  return s;
}
function group(g) {
  if (g.timed > g.count) throw Error();
  return {
    label: text(g.label), name: g.name == null ? undefined : text(g.name),
    count: count(g.count), timed: count(g.timed), minutes: count(g.minutes),
    approximate: g.approximate === true,
  };
}

export function publicJournal({days, branches, issues}) {
  if (!Array.isArray(issues) || issues.length || !Array.isArray(days) || days.length > 7)
    throw Error();
  const dates = new Set();
  const summaries = days.map(({date, groups, metrics: m}, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text(date)) ||
        new Date(date).toISOString().slice(0,10) !== date ||
        (i && days[i-1].date >= date)) throw Error();
    dates.add(date);
    return {date, groups: groups.map(group), metrics: {
      steps: optional(m.steps), sleep: optional(m.sleep), naps: optional(m.naps),
      napOnly: m.napOnly === true, sessions: count(m.sessions),
      focusSeconds: optional(m.focusSeconds),
    }};
  });
  function activity(a) {
    if (!dates.has(a.date)) throw Error();
    return {date: a.date, minutes: optional(a.minutes), approximate: a.approximate === true,
      focusSeconds: optional(a.focusSeconds)};
  }
  // Only branches derived from visible activities. Saved skill definitions are private.
  const practice = branches.map(b => {
    if (b.derived !== true) throw Error();
    return {topic: text(b.topic), label: text(b.label), derived: true,
      nodes: b.nodes.map(n => ({
        name: text(n.name), children: [], activity: n.activity.map(activity),
      }))};
  });
  return {days: summaries, branches: practice, issues: [], updated: new Date().toISOString()};
}
