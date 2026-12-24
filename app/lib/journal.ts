import type { JournalDay, JournalGroup } from "../types/journal";
import type { LibraryItem } from "../data/library";

export const fmt = (date: string) => date.slice(5).replace("-", ".");
export const range = (days: JournalDay[]) => days.length > 1 ? fmt(days[0].date) + " — " + fmt(days[days.length - 1].date) : fmt(days[0].date);
export const dayLink = (date: string) => "/now/?day=" + date;
export const weekDay = (date: string) => "日一二三四五六"[new Date(date).getUTCDay()];

export function totals(rows: JournalGroup[]) {
  return rows.reduce((sum, g) => ({
    count: sum.count + g.count, timed: sum.timed + g.timed, minutes: sum.minutes + g.minutes,
    approximate: sum.approximate || g.approximate,
  }), { count: 0, timed: 0, minutes: 0, approximate: false });
}

export function duration(t: ReturnType<typeof totals>, short = false) {
  if (!t.timed) return "未計時";
  const h = Math.floor(t.minutes / 60);
  const m = t.minutes % 60;
  return (t.approximate ? "約 " : "") +
    [h ? h + (short ? "h" : " 小時") : "", m || !h ? m + (short ? "m" : " 分鐘") : ""].filter(Boolean).join(" ");
}

export function groupDays(days: JournalDay[], byWork = false) {
  const map = new Map<string, {label: string; name?: string; dates: string[]; rows: JournalGroup[]}>();
  for (const { date, groups } of days) for (const group of groups) {
    const {label, name} = group;
    const key = byWork && name ? label + ":" + name : label;
    const row = map.get(key) || {label, name: byWork ? name : undefined, dates: [] as string[], rows: [] as JournalGroup[]};
    if (!row.dates.includes(date)) row.dates.push(date);
    row.rows.push(group);
    map.set(key, row);
  }
  return [...map.values()].map(({rows, ...rest}) => ({...rest, ...totals(rows)}))
    .sort((a, b) => b.minutes - a.minutes || b.count - a.count);
}

export type Work = ReturnType<typeof groupDays>[number];
export type Book = Pick<LibraryItem, "slug" | "category" | "title" | "image" | "rating" | "note">;
export function related<T extends Pick<Book, "category" | "title">>(work: Work, books: T[]) {
  const category = work.label === "遊戲" ? "game" : work.label === "動畫" ? "anime" : work.label === "電影" ? "movie" : undefined;
  if (!category || !work.name) return;
  const name = work.name;
  const shelf = books.filter(b => b.category === category);
  const direct = shelf.find(b => b.title === name || b.title.startsWith(name + " "));
  if (direct) return { matches: [direct], series: false };
  const prefix = name.split(" ")[0];
  if (prefix.length < 3 || prefix === name) return;
  const matches = shelf.filter(b => b.title.startsWith(prefix + " "));
  if (matches.length) return {matches, series: true};
}
export const bookLink = (book: Pick<Book, "slug" | "category" | "title">) => "/library/" + book.category + "/?q=" + encodeURIComponent(book.title) + "#item-" + book.slug;

export function elapsed(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [hours && hours+" 小時", minutes && minutes+" 分", remainder && remainder+" 秒"]
    .filter(Boolean).join(" ") || "0 分";
}
