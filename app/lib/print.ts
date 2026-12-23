import { duration, elapsed, groupDays } from "./journal";
import type { JournalDay } from "../types/journal";

export type Etching = {
  label: string;
  value: string;
  ink: string;
  petals: number;
  turns: number;
  scale: string;
  marks?: number;
};

const activityInk: Record<string, [string, number]> = {
  遊戲: ["gold", 8],
  音樂練習: ["blue", 5],
  運動訓練: ["red", 6],
  開發: ["blue", 4],
  動畫: ["purple", 9],
  閱讀: ["jade", 5],
  寫作: ["red", 4],
};

const englishLabels: Record<string, string> = {
  步行: "Walking",
  小睡: "Nap",
  睡眠: "Sleep",
  專注: "Focus",
  遊戲: "Gaming",
  動畫: "Anime",
  電影: "Movies",
  交通: "Travel",
  生活: "Daily life",
  開發: "Coding",
  寫作: "Writing",
  音樂練習: "Music practice",
  音樂: "Music",
  合奏: "Ensemble",
  創作: "Composition",
  運動訓練: "Workout",
  閱讀: "Reading",
  實驗: "Experiments",
  日文: "Japanese",
  競賽練習: "Contest practice",
  其他活動: "Other activities",
};

function shortTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = seconds % 60;
  return [h && h + "h", m && m + "m", s && s + "s"].filter(Boolean).join(" ") || "0m";
}

export function printLayers(day: JournalDay, locale: "zh-TW" | "en" = "zh-TW") {
  const layers: Etching[] = [];
  // The public edition draws the same plate from published work, one category per layer.
  if (day.catalog) {
    const { posts, talks, anime, games, movies, artists } = day.catalog;
    const counts = [
      ["近況", "Talks", talks, "jade", 7],
      ["文章", "Posts", posts, "purple", 5],
      ["動畫", "Anime", anime, "red", 6],
      ["遊戲", "Games", games, "blue", 5],
      ["電影", "Movies", movies, "gold", 8],
      ["藝人", "Artists", artists, "ochre", 4],
    ] as const;
    for (const [zh, en, total, ink, petals] of counts) {
      if (!total) continue;
      const unit = Math.ceil(total / 48);
      layers.push({
        label: locale === "en" ? en : zh,
        value: String(total),
        ink,
        petals,
        turns: total / unit,
        scale: unit + " 筆",
      });
    }
    return layers;
  }
  const m = day.metrics;
  const en = locale === "en";
  const name = (label: string) => (en ? (englishLabels[label] ?? "Other activities") : label);
  const time = en ? shortTime : elapsed;
  function add(label: string, value: string, ink: string, petals: number, amount: number, steps = false) {
    // One complete contour per unit. Adapt the legend for unusually long logs.
    const base = steps ? 250 : 5;
    const unit = base * Math.max(1, Math.ceil(amount / (base * 60)));
    const scale = en ? unit + (steps ? " steps" : " min") : unit + (steps ? " 步" : " 分鐘");
    layers.push({ label: name(label), value, ink, petals, turns: amount / unit, scale });
  }
  if (m?.steps != null) {
    const suffix = en ? (m.steps === 1 ? " step" : " steps") : " 步";
    add("步行", m.steps.toLocaleString(locale) + suffix, "jade", 7, m.steps, true);
  }
  if (m?.sleep != null) add(m.napOnly ? "小睡" : "睡眠", time(m.sleep * 60), "purple", 5, m.sleep);
  if (m?.focusSeconds != null) add("專注", time(m.focusSeconds), "blue", 9, m.focusSeconds / 60);
  for (const g of groupDays([day])) {
    if (g.label === "專注" && m?.focusSeconds != null) continue;
    const [ink, petals] = activityInk[g.label] || ["ochre", 4];
    if (g.timed) {
      const value = en ? (g.approximate ? "~" : "") + shortTime(g.minutes * 60) : duration(g);
      add(g.label, value, ink, petals, g.minutes);
    }
    const marks = g.count - g.timed;
    if (marks) {
      const value = en ? marks + (marks === 1 ? " entry" : " entries") : marks + " 筆";
      layers.push({
        label: name(g.label),
        value,
        ink,
        petals,
        turns: 0,
        scale: en ? "1 entry" : "1 筆",
        marks,
      });
    }
  }
  return layers;
}
export const printLink = (date: string) => "/?print=" + date + "#daily-print";
