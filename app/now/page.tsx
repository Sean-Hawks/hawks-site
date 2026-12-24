import { Suspense } from "react";
import TypeTitle from "../components/TypeTitle";
import Header from "../components/Header";
import { getAllLibraryItems } from "../lib/library";
import { getSortedTalksData } from "../lib/talks";
import { loadPersonalPreview } from "../lib/journal-preview";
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
  const initial = await loadPersonalPreview();
  const library = getAllLibraryItems()
    .filter(item => ["anime", "game", "movie"].includes(item.category))
    .map(({slug, category, title}) => ({slug, category, title}));
  const posts = getSortedTalksData().map(journalNote);
  return <Dashboard initial={initial} library={library} posts={posts} />;
}
