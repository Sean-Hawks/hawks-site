"use client";

import { useMemo, useRef, type CSSProperties } from "react";
import type { LibraryItem } from "../data/library";
import type { Post, Talk } from "../types";
import { useJournalDays } from "../lib/use-published-journal";
import type { JournalDay } from "../types/journal";
import Header from "../components/Header";
import { usePrintDay } from "../components/DailyPrint";
import { printLayers } from "../lib/print";
import Commands from "./Commands";
import Terminal from "./Terminal";
import Pages from "./Pages";
import Press, { accentFor } from "./Press";
import { OpenCommands, useEditionTheme } from "./SiteFrame";
import { toggleTheme } from "../lib/appearance";
import s from "./edition.module.css";

export type HomeData = { journal: JournalDay[]; posts: Post[]; talks: Talk[]; libraryItems: LibraryItem[] };

export default function Exhibition(props: HomeData) {
  const { posts, talks, libraryItems } = props;
  const journal = useJournalDays(props.journal);
  const plates = useMemo<JournalDay[]>(() => {
    if (journal.length) return journal;
    const date = [...posts, ...talks, ...libraryItems]
      .map((item) => item.date)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort()
      .at(-1);
    if (!date) return [];
    const count = (category: LibraryItem["category"]) =>
      libraryItems.filter((item) => item.category === category).length;
    return [
      {
        date,
        groups: [],
        catalog: {
          posts: posts.length,
          talks: talks.length,
          anime: count("anime"),
          games: count("game"),
          movies: count("movie"),
          artists: count("artist"),
        },
      },
    ];
  }, [journal, posts, talks, libraryItems]);
  const { day } = usePrintDay(plates);
  const panel = useRef<HTMLDialogElement>(null);
  const theme = useEditionTheme();
  return (
    <div
      data-display={theme}
      className={s.edition}
      style={{ "--dayInk": day ? accentFor(printLayers(day)) : "#2543e6" } as CSSProperties}
    >
      <div id="top" className={s.station}>
        <OpenCommands.Provider value={() => panel.current?.showModal()}>
          <Header />
        </OpenCommands.Provider>
        <main id="main-content" tabIndex={-1}>
          <Press days={plates} />
          <Pages posts={props.posts} talks={props.talks} libraryItems={props.libraryItems} />
        </main>
        <Commands panel={panel} home toggle={toggleTheme} />
      </div>
      <Terminal
        day={day}
        contents={[
          { label: "Posts", value: props.posts.length },
          { label: "Notes", value: props.talks.length },
          { label: "Library", value: props.libraryItems.length },
        ]}
      />
    </div>
  );
}
