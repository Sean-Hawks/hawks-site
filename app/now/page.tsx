import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import InkTitle from "../impressions/InkTitle";
import TypeTitle from "../components/TypeTitle";
import Header from "../components/Header";
import { getAllLibraryItems } from "../lib/library";
import { getSortedTalksData } from "../lib/talks";
import { loadPersonalPreview } from "../lib/journal-preview";
import { bookLink, fmt, groupDays, related } from "../lib/journal";
import { getRotation, type Rotation } from "./feeds";
import { journalNote } from "./journal-note";
import Dashboard from "./Dashboard";
import RotationHeader from "./RotationHeader";
import hero from "./rotation.module.css";
import s from "./now.module.css";

export const metadata = {
  title: "最近的我 · Now",
  description: "最近聽的歌、玩的遊戲、寫下的近況和收藏。",
  alternates: { canonical: "https://hawks.tw/now/" },
};

// Cache only the public feed. Journal data stays in the local preview loader.
let recent: { until: number; result: Promise<Rotation> } | undefined;
function loadRecent() {
  if (!recent || Date.now() >= recent.until) {
    recent = {
      until: Date.now() + 60000,
      result: getRotation().catch(() => {
        recent = undefined;
        return {};
      }),
    };
  }
  return recent.result;
}

async function Recent() {
  // The exported page fetches the public feed in the browser, like /stats/.
  return <RotationHeader initial={process.env.NODE_ENV === "development" ? await loadRecent() : {}} />;
}

export default function NowPage() {
  return (
    <div className="site-shell min-h-screen text-[rgb(var(--text))]">
      <Header />
      <main id="main-content" tabIndex={-1} className={s.page}>
        <header className={hero.hero}>
          <h1>
            <TypeTitle name="Now" text="最近的我" />
          </h1>
          <Suspense
            fallback={
              <p className={hero.pending} role="status">
                正在整理最近的音樂與遊戲…
              </p>
            }
          >
            <Recent />
          </Suspense>
        </header>
        <Suspense
          fallback={
            <p className={s.foot} role="status">
              正在讀取手帳…
            </p>
          }
        >
          <Journal />
        </Suspense>
      </main>
    </div>
  );
}

async function Journal() {
  const { days, branches, issues } = await loadPersonalPreview();
  const library = getAllLibraryItems();
  if (!days.length && !branches.length) {
    const talks = getSortedTalksData().slice(0, 3).map(journalNote);
    const picks = library
      .filter((item) => ["playing", "watching", "rewatching", "completed"].includes(item.status))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
    const statuses: Record<string, string> = {
      playing: "正在玩",
      watching: "正在看",
      rewatching: "二刷中",
      completed: "已完結",
    };
    return (
      <section id="journal" className={s.journal} aria-label="近況與收藏">
        <div className={s.heading}>
          <h2>
            <InkTitle>Journal</InkTitle> <small>近況與收藏</small>
          </h2>
        </div>
        <div className={s.spread}>
          <div className={s.entry}>
            {talks.map((post) => (
              <Link className={s.note} key={post.id} href={`/talk/${post.id}/`}>
                <time dateTime={post.date}>{fmt(post.date)}　TALK</time>
                <span>
                  {post.title} <ArrowUpRight aria-hidden size={18} />
                </span>
              </Link>
            ))}
          </div>
          <ul className={s.activities} aria-label="近期收藏">
            {picks.map((item) => (
              <li key={item.slug}>
                <small>{statuses[item.status]}</small>
                <b>
                  <Link href={bookLink(item)}>
                    {item.title} <ArrowUpRight size={15} />
                  </Link>
                </b>
                <span>{item.rating !== null ? item.rating + " / 10" : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  const links = groupDays(days, true).flatMap((work) => {
    const match = related(work, library);
    if (!match || match.series) return [];
    return [{ label: work.label, name: work.name, href: bookLink(match.matches[0]) }];
  });
  const posts = getSortedTalksData()
    .filter((t) => days.some((d) => d.date === t.date))
    .map(journalNote);
  return <Dashboard days={days} branches={branches} issues={issues} links={links} posts={posts} />;
}
