"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus, Pause, Play } from "lucide-react";
import { collectHeroSlides, featuredLibraryItems, libraryHref } from "../components/ClassicHome";
import Signoff from "./Signoff";
import InkTitle from "./InkTitle";
import Develop from "./Develop";
import Comments from "../components/Comments";
import { resumeItems, sortResumeItemsByDate } from "../data/resume";
import { projects } from "../data/projects";
import type { HomeData } from "./Exhibition";
import s from "./edition.module.css";

type PageData = Omit<HomeData, "journal">;

const dotted = (date: string) => date.replaceAll("-", ".");
const num = (n: number) => String(n).padStart(2, "0");

function Journal({ posts, talks }: PageData) {
  const frames = useMemo(() => collectHeroSlides(posts, talks), [posts, talks]);
  const [frame, setFrame] = useState(0);
  const [playing, play] = useState(false);
  const [filter, setFilter] = useState("全部");
  const slide = frames[frame];
  const articles = [
    ...talks.map((t) => ({
      href: "/talk/" + t.id + "/",
      date: t.date,
      title: t.titleGenerated ? "一則近況" : t.title,
      tag: "近況",
    })),
    ...posts.map((p) => ({ href: "/blog/" + p.slug + "/", date: p.date, title: p.title, tag: "文章" })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const visible = articles.filter((a) => filter === "全部" || a.tag === filter).slice(0, 5);
  useEffect(() => {
    if (!playing || !frames.length) return;
    const timer = setInterval(() => setFrame((prev) => (prev + 1) % frames.length), 4600);
    return () => clearInterval(timer);
  }, [frames.length, playing]);
  return (
    <section id="journal" className={s.wrap + " " + s.chapter}>
      <header className={s.title}>
        <h2>
          <InkTitle>Journal</InkTitle>
          <sup>01</sup>
        </h2>
        <Link href="/blog/">
          文章與近況 <ArrowUpRight />
        </Link>
      </header>
      <div className={s.journal}>
        <figure>
          <Link href={slide.href} className={s.photo}>
            <Image
              key={slide.src}
              fill
              src={slide.src}
              alt={slide.alt}
              sizes="(max-width: 740px) 90vw, 42vw"
            />
            <Develop key={"ink-" + slide.src} />
            <span>
              相簿　{num(frame + 1)} / {num(frames.length)}
            </span>
          </Link>
          <figcaption>
            <Link href={slide.href}>{slide.label} ↗</Link>
            <div className={s.arrows}>
              <button
                aria-label="上一張照片"
                onClick={() => setFrame((frame + frames.length - 1) % frames.length)}
              >
                <ArrowLeft />
              </button>
              <button aria-label={playing ? "暫停照片" : "播放照片"} onClick={() => play(!playing)}>
                {playing ? <Pause /> : <Play />}
              </button>
              <button aria-label="下一張照片" onClick={() => setFrame((frame + 1) % frames.length)}>
                <ArrowRight />
              </button>
            </div>
          </figcaption>
        </figure>
        <div>
          <div className={s.filters} role="group" aria-label="文章分類">
            {["全部", "文章", "近況"].map((t) => (
              <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)}>
                {t}
              </button>
            ))}
          </div>
          <div key={filter} className={s.lines}>
            {visible.map((a) => (
              <Link href={a.href} key={a.href} className={s.article}>
                <div>
                  <span>
                    {dotted(a.date)}　/　{a.tag}
                  </span>
                  <h3>{a.title}</h3>
                </div>
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Collection({ libraryItems }: PageData) {
  const books = featuredLibraryItems(libraryItems);
  return (
    <section className={s.library}>
      <div className={s.wrap}>
        <header className={s.title}>
          <h2>
            <InkTitle>On repeat</InkTitle>
            <sup>02</sup>
          </h2>
          <Link href="/library/">
            打開收藏 <ArrowUpRight />
          </Link>
        </header>
        <div className={s.shelf}>
          {books.map((book, i) => (
            <Link href={libraryHref(book)} key={book.id}>
              <div className={s.jacket}>
                <Image
                  fill
                  sizes="(max-width: 740px) 40vw, 22vw"
                  src={book.image.src}
                  alt={book.image.alt}
                  style={{ objectFit: book.image.fit === "contain" ? "contain" : "cover" }}
                />
                <Develop />
              </div>
              <span>
                0{i + 1} / {book.category} {book.rating != null && "　" + book.rating.toFixed(1)}
              </span>
              <h3>{book.title} ↗</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Index() {
  const past = sortResumeItemsByDate(resumeItems).slice(0, 3);
  return (
    <section className={s.wrap + " " + s.chapter}>
      <header className={s.title}>
        <h2>
          <InkTitle>Works &amp; Life</InkTitle>
          <sup>03</sup>
        </h2>
        <Link href="/timeline/">
          經歷時間軸 <ArrowUpRight />
        </Link>
      </header>
      <div className={s.index}>
        <div>
          <Link href="/project/">
            程式與作品 <ArrowUpRight />
          </Link>
          {projects.slice(0, 3).map((project) => (
            <a href={project.link} target="_blank" rel="noreferrer" key={project.title}>
              <span>{project.tags.slice(0, 3).join(" / ")}</span>
              <h3>{project.title}</h3>
            </a>
          ))}
        </div>
        <div>
          <Link href="/timeline/">
            近期經歷 <ArrowUpRight />
          </Link>
          {past.map((item) => (
            <Link href={item.links?.find((l) => !l.external)?.href ?? "/timeline/"} key={item.title}>
              <span>
                {item.period}　/　{item.categories[0]}
              </span>
              <h3>{item.title}</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Colophon() {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const reveal = () => {
      if (panel.current && window.location.hash.startsWith("#comment")) panel.current.open = true;
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return (
    <footer className={s.wrap + " " + s.colophon}>
      <details ref={panel}>
        <summary>
          留言給我 <Plus />
        </summary>
        <Comments />
      </details>
      <Signoff home />
    </footer>
  );
}

export default function Pages(props: PageData) {
  return (
    <>
      <Journal {...props} />
      <Collection {...props} />
      <Index />
      <Colophon />
    </>
  );
}
