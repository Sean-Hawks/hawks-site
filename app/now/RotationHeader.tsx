"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Develop from "../impressions/Develop";
import { coverFor, getRotation, sources, type Entry, type Rotation, type Source } from "./feeds";
import s from "./rotation.module.css";

const number = (n: number) => String(n).padStart(2, "0");
const taipei = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Share lookups across repeated listens, tab changes and dev-mode effect replays.
// Only the small URL promises are retained, never a history of decoded images.
const covers = new Map<string, Promise<string | undefined>>();
function lookup(entry: Entry) {
  const key = entry.href ?? entry.title;
  const existing = covers.get(key);
  if (existing) return existing;
  if (covers.size >= 24) covers.delete(covers.keys().next().value!);
  const pending = coverFor(entry, AbortSignal.timeout(5000))
    .catch(() => undefined)
    .then((url) => {
      if (!url && covers.get(key) === pending) covers.delete(key);
      return url;
    });
  covers.set(key, pending);
  return pending;
}

function Cover({ entry, active, nearby }: { entry: Entry; active: boolean; nearby: boolean }) {
  const [cover, setCover] = useState<string>();
  useEffect(() => {
    if (cover || !(active || nearby)) return;
    let mounted = true;
    function load() {
      void lookup(entry).then((url) => {
        if (mounted) setCover(url);
      });
    }
    // Wait until the selection settles before preparing the next and previous covers.
    const timer = active ? undefined : window.setTimeout(load, 500);
    if (active) load();
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [active, nearby, cover, entry]);
  if (!cover) return null;
  return (
    <span className={s.image} data-active={active}>
      {/* Public album covers are not part of the static image manifest. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cover}
        alt=""
        crossOrigin="anonymous"
        referrerPolicy="no-referrer"
        fetchPriority={active ? "high" : "low"}
        decoding="async"
        onError={(e) => {
          e.currentTarget.hidden = true;
          covers.delete(entry.href ?? entry.title);
        }}
      />
      <Develop retain />
    </span>
  );
}

function Artwork({ rows, source, index }: { rows: Entry[]; source: Source; index: number }) {
  const entry = rows[index];
  const game = source === "Nintendo" || source === "Steam";
  // Keep a stable DOM order for the five most recent rows. Duplicate listens share a canvas.
  const keyOf = (item: Entry) => item.href ?? item.title;
  const unique = new Map(rows.map((item) => [keyOf(item), item]));
  const previous = rows[(index + rows.length - 1) % rows.length];
  const next = rows[(index + 1) % rows.length];
  return (
    <div className={game ? s.game : s.record} aria-hidden="true">
      {!game && (
        <div className={s.disc}>
          <div>
            <span>HAWKS.TW</span>
            <i />
            <span>33 ⅓ RPM</span>
          </div>
        </div>
      )}
      <div className={s.sleeve}>
        <span className={s.print}>{entry.title}</span>
        {[...unique].map(([key, item]) => (
          <Cover
            key={key}
            entry={item}
            active={key === keyOf(entry)}
            nearby={key === keyOf(previous) || key === keyOf(next)}
          />
        ))}
        <div className={s.strip}>
          <span>{game ? source : "HAWKS.TW"}</span>
          <i />
          {game ? "GAME" : "SIDE A"}　{number(index + 1)}
        </div>
      </div>
    </div>
  );
}

export default function RotationHeader({ initial }: { initial: Rotation }) {
  const [data, setData] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [selection, setSelection] = useState<{ source: Source; index: number }>({
    source: "Spotify",
    index: 0,
  });
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const next = await getRotation();
        if (active) {
          setData(next);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      }
    }
    if (!Object.keys(initial).length) void refresh();
    const timer = window.setInterval(refresh, 300000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [initial]);

  const available = (Object.keys(sources) as Source[]).filter((key) => data[key]);
  const source = data[selection.source] ? selection.source : available[0];
  const feed = data[source];
  const index = feed?.rows[selection.index] ? selection.index : 0;
  const entry = feed?.rows[index];
  const game = source === "Nintendo" || source === "Steam";
  const choose = (n: number) => setSelection({ source, index: n });
  return entry && feed ? (
    <>
      <div className={s.catalog}>
        <div className={s.tabs} role="group" aria-label="我的音樂與遊戲">
          {available.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === source}
              onClick={() => setSelection({ source: key, index: 0 })}
            >
              {sources[key]}
            </button>
          ))}
        </div>
        <ol className={s.list}>
          {feed.rows.map((row, i) => (
            <li key={i} data-selected={i === index}>
              <button type="button" onClick={() => choose(i)} aria-pressed={i === index}>
                <span>{number(i + 1)}</span>
                <b>{row.title}</b>
                <small>{row.detail}</small>
              </button>
              {row.href && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={row.href}
                  aria-label={"在 " + (game ? "Steam" : "Spotify") + " 開啟 " + row.title}
                >
                  <ArrowUpRight size={17} />
                </a>
              )}
            </li>
          ))}
        </ol>
        <div className={s.meta}>
          <span>
            {game
              ? "最近遊玩 · 累計時數"
              : source === "Spotify"
                ? feed.viaStats
                  ? "Spotify via stats.fm"
                  : "Spotify"
                : "stats.fm · 近四週播放次數"}
          </span>
          <time dateTime={feed.updated}>
            {failed ? "上次同步" : "同步"} {taipei.format(new Date(feed.updated)).replace(/\s+/g, " ")}
          </time>
        </div>
      </div>
      <figure className={s.feature}>
        <div className={s.stage}>
          <Artwork rows={feed.rows} index={index} source={source} />
        </div>
        <figcaption>
          <button
            type="button"
            aria-label="上一筆"
            onClick={() => choose((index + feed.rows.length - 1) % feed.rows.length)}
          >
            <ArrowLeft size={19} />
          </button>
          <span aria-live="polite">
            <i>{number(index + 1)}</i> / {number(feed.rows.length)}
            <b>{entry.title}</b>
          </span>
          <button type="button" aria-label="下一筆" onClick={() => choose((index + 1) % feed.rows.length)}>
            <ArrowRight size={19} />
          </button>
        </figcaption>
      </figure>
    </>
  ) : (
    <p className={s.pending} role="status">
      {failed ? "暫時讀不到音樂與遊戲紀錄。" : "正在整理最近的音樂與遊戲…"}
    </p>
  );
}
