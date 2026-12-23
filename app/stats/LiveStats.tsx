"use client";
import { useState, useEffect } from "react";
import type { LibraryItem } from "../data/library";
import Link from "next/link";
import { ArrowUpRight, Disc3, Gamepad2 } from "lucide-react";
import SignalPageHeader from "../components/SignalPageHeader";
type Row = { title: string; detail: string; href?: string };
type Platform = { rows: Row[]; viaStats?: boolean; updated?: string };
export type Snapshot = {
  updated?: string;
  platforms: Record<string, Platform>;
};

export default function LiveStats({
  initial,
  games,
}: {
  initial: Snapshot;
  games: Pick<LibraryItem, "title" | "tags" | "rating" | "link">[];
}) {
  const [{ updated, platforms }, setSnapshot] = useState(initial);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch(
          "https://hawks-stats-live.sean-hawks.workers.dev/v1/stats",
          { signal: AbortSignal.timeout(12000), credentials: "omit" },
        );
        if (!res.ok) throw Error();
        const next: Snapshot = await res.json();
        if (!next.updated || !next.platforms) throw Error();
        if (alive) {
          setSnapshot(next);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    }
    void load();
    const timer = setInterval(load, 300000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  const panels = [
    ["Spotify", "最近播放"],
    ["stats.fm", "近四週常聽歌曲"],
    ["Steam", "最近遊玩 · 累計時間"],
    ["Nintendo", "最近遊玩 · 累計時間"],
    ["PlayStation", "最近遊玩 · 累計時間"],
  ];
  return (
    <>
      <SignalPageHeader
        name="Stats"
        title="聽歌與遊戲紀錄"
        description="最近在聽的歌、反覆播放的曲子，還有花時間玩過的遊戲。"
      >
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link
            className="font-bold text-[rgb(var(--accent))] hover:underline"
            href="/library/"
          >
            ← 回到收藏
          </Link>
          {failed && <span role="status">暫時無法更新，稍後會自動重試。</span>}
          {updated && (
            <time className="text-[rgb(var(--muted))]" dateTime={updated}>
              最近更新於{" "}
              {new Date(updated).toLocaleString("zh-TW", {
                timeZone: "Asia/Taipei",
                dateStyle: "medium",
                timeStyle: "short",
              })}
              （台北）
            </time>
          )}
        </div>
      </SignalPageHeader>
      <div className="grid gap-5 md:grid-cols-6">
        {panels.map(([name, label], index) => {
          const data = platforms[name];
          const music = index < 2;
          const Icon = music ? Disc3 : Gamepad2;
          const fallback = games.filter((g) =>
            name === "Nintendo"
              ? g.tags.some((tag) => /^(nintendo|switch( 2)?)$/i.test(tag)) ||
                g.link?.includes("nintendo.com/")
              : name === "PlayStation" && g.link?.includes("playstation.com/"),
          );
          const rows: Row[] =
            data?.rows ??
            fallback.slice(0, 5).map((g) => ({
              title: g.title,
              detail: g.rating == null ? "" : `評分 ${g.rating} / 10`,
              href: g.link,
            }));
          return (
            <section
              key={name}
              className={`home-panel min-w-0 p-5 ${music ? "md:col-span-3" : "md:col-span-2"}`}
            >
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Icon
                  aria-hidden
                  className="size-5 text-[rgb(var(--accent))]"
                />
                {name}
              </h2>
              <p className="mt-1 mb-4 text-xs text-[rgb(var(--muted))]">
                {data
                  ? label + (data.viaStats ? " · 來自 stats.fm" : "")
                  : rows.length
                    ? "站內收藏 · 尚未同步遊玩紀錄"
                    : label}
              </p>
              {data?.updated && (
                <time
                  className="block mb-2 text-xs text-[rgb(var(--muted))]"
                  dateTime={data.updated}
                >
                  上次同步{" "}
                  {new Date(data.updated).toLocaleString("zh-TW", {
                    timeZone: "Asia/Taipei",
                    month: "numeric",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
              )}
              {rows.length ? (
                <ol className="divide-y divide-[rgb(var(--line)/0.12)]">
                  {rows.map(({ title, detail, href }, i) => (
                    <li key={i} className="flex items-baseline gap-3 py-3">
                      <span className="font-mono text-xs text-[rgb(var(--muted))]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 text-sm leading-6 wrap-anywhere">
                        {href ? (
                          <a
                            className="font-bold hover:text-[rgb(var(--accent))] hover:underline"
                            href={href}
                          >
                            {title}{" "}
                            <ArrowUpRight
                              aria-hidden
                              className="inline size-3"
                            />
                          </a>
                        ) : (
                          <strong>{title}</strong>
                        )}
                        <p className="text-xs text-[rgb(var(--muted))]">
                          {detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-[rgb(var(--muted))]">
                  {data ? "暫無紀錄" : "尚未同步"}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
