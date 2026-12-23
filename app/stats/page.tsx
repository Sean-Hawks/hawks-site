import { existsSync, readFileSync } from "node:fs";
import type { Metadata } from "next";
import Header from "../components/Header";
import ThemeStyles from "../components/ThemeStyles";
import { getAllLibraryItems } from "../lib/library";

import LiveStats, { type Snapshot } from "./LiveStats";

export const metadata: Metadata = {
  title: "Stats · 聽歌與遊戲紀錄",
  description: "Hawks 的最近播放、常聽歌曲與遊戲紀錄。",
  alternates: { canonical: "https://hawks.tw/stats/" },
};

export default function StatsPage() {
  const path = ".activity/stats.json";
  const initial: Snapshot = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : { platforms: {} };
  const games = getAllLibraryItems().filter(
    (item) =>
      item.category === "game" && ["playing", "played"].includes(item.status),
  );
  return (
    <div className="site-shell min-h-screen text-[rgb(var(--text))]">
      <ThemeStyles />
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-12 sm:py-16"
      >
        <LiveStats
          initial={initial}
          games={games.map(({ title, tags, rating, link }) => ({
            title,
            tags,
            rating,
            link,
          }))}
        />
      </main>
    </div>
  );
}
