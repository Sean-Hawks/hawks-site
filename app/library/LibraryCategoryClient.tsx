"use client";

import Develop from "../impressions/Develop";
import TypeTitle from "../components/TypeTitle";
import { useQueryParams } from "../lib/use-query-params";

import React from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Disc3,
  Film,
  Gamepad2,
  Heart,
  PlayCircle,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Tags,
  Tv,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type {
  LibraryCategory,
  LibraryCategoryInfo,
  LibraryItem,
  LibraryRecommendation,
  LibraryStatus,
} from "../data/library";
import ImdbRating from "./ImdbRating";

type StatusFilter = "all" | LibraryStatus;
type RecommendationFilter = "all" | LibraryRecommendation;
type SortMode = "rating" | "year" | "title";

const recommendationOptions: Array<{
  label: string;
  value: RecommendationFilter;
}> = [
  { label: "全部", value: "all" },
  { label: "極推薦", value: "brilliant" },
  { label: "很喜歡", value: "favorite" },
  { label: "推薦", value: "recommended" },
  { label: "普通", value: "casual" },
];

const statusOptions: Array<{ label: string; value: StatusFilter }> = [
  { label: "全部", value: "all" },
  { label: "已看完", value: "watched" },
  { label: "已聽過", value: "listened" },
  { label: "● 觀看中", value: "watching" },
  { label: "● 遊玩中", value: "playing" },
  { label: "已玩過", value: "played" },
  { label: "● 二刷中", value: "rewatching" },
  { label: "暫時擱置", value: "paused" },
  { label: "已完結", value: "completed" },
  { label: "○ 待補", value: "planned" },
  { label: "推薦", value: "recommended" },
];

const sortOptions: Array<{ label: string; value: SortMode }> = [
  { label: "評分", value: "rating" },
  { label: "年份", value: "year" },
  { label: "標題", value: "title" },
];

const categoryMeta: Record<
  LibraryCategory,
  { label: string; Icon: typeof Tv; tone: string }
> = {
  anime: {
    label: "動畫",
    Icon: Tv,
    tone: "border-[rgb(var(--line))]",
  },
  movie: {
    label: "電影",
    Icon: Film,
    tone: "border-[rgb(var(--line))]",
  },
  artist: {
    label: "音樂",
    Icon: Disc3,
    tone: "border-[rgb(var(--line))]",
  },
  game: {
    label: "遊戲",
    Icon: Gamepad2,
    tone: "border-[rgb(var(--line))]",
  },
};

const recommendationMeta: Record<
  LibraryRecommendation,
  { label: string; Icon: typeof Star }
> = {
  brilliant: { label: "極推薦", Icon: Award },
  favorite: { label: "很喜歡", Icon: Heart },
  recommended: { label: "推薦", Icon: Star },
  casual: { label: "普通", Icon: Sparkles },
};

const statusMeta: Record<
  LibraryStatus,
  { label: string; className: string; Icon?: typeof PlayCircle }
> = {
  watched: {
    label: "已看完",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  listened: {
    label: "已聽過",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  watching: {
    label: "● 觀看中",
    Icon: PlayCircle,
    className:
      "text-[var(--status-ok)]",
  },
  playing: {
    label: "● 遊玩中",
    Icon: PlayCircle,
    className:
      "text-[var(--status-ok)]",
  },
  played: {
    label: "已玩過",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  rewatching: {
    label: "● 二刷中",
    Icon: PlayCircle,
    className:
      "text-[var(--status-ok)]",
  },
  paused: {
    label: "暫時擱置",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  completed: {
    label: "已完結",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  planned: {
    label: "○ 待補",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
  recommended: {
    label: "推薦",
    className:
      "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))]",
  },
};

function includesTerm(item: LibraryItem, terms: string[]) {
  const haystack = [
    item.title,
    item.subtitle,
    item.year,
    item.status,
    statusMeta[item.status].label,
    item.recommendation,
    item.rating === null ? "n/a unrated" : item.rating.toString(),
    item.note,
    item.tags.join(" "),
    item.recommendedWorks.map((work) => work.title).join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

function ratingValue(item: LibraryItem) {
  return item.rating ?? -1;
}

function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <div className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[rgb(var(--muted))]">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={[
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              value === option.value
                ? "border-[rgb(var(--accent)/0.28)] bg-[rgb(var(--accent)/0.14)] text-[rgb(var(--accent))]"
                : "border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))] hover:text-[rgb(var(--text))]",
            ].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Rating({ rating }: { rating: LibraryItem["rating"] }) {
  const filledStars =
    rating === null ? 0 : Math.max(0, Math.min(5, Math.round(rating / 2)));

  return (
    <div className="flex items-center gap-2">
      <div
        className="flex"
        aria-label={
          rating === null
            ? "Rating not available"
            : `Rating ${rating.toFixed(1)} out of 10`
        }
      >
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            className={[
              "h-4 w-4",
              index < filledStars
                ? "fill-[rgb(var(--accent))] text-[rgb(var(--accent))]"
                : "text-[rgb(var(--line)/0.25)]",
            ].join(" ")}
          />
        ))}
      </div>
      <span className="rounded-md bg-[rgb(var(--accent)/0.12)] px-2 py-1 text-xs font-bold text-[rgb(var(--accent))]">
        {rating === null ? "N/A" : rating.toFixed(1)}
      </span>
    </div>
  );
}

function LibraryCard({ item }: { item: LibraryItem }) {
  const category = categoryMeta[item.category];
  const recommendation = recommendationMeta[item.recommendation];
  const CategoryIcon = category.Icon;
  const RecommendationIcon = recommendation.Icon;
  const hasDetail = item.hasReview || item.recommendedWorks.length > 0;
  const status = statusMeta[item.status];
  const StatusIcon = status.Icon;
  const isCase = item.image.fit === "case";
  const imageBlock = (
    <div className={`group relative block overflow-hidden bg-[rgb(var(--line)/0.05)] sm:h-full sm:min-h-[300px] ${isCase ? "aspect-[2/3] sm:aspect-auto" : "h-72"}`}>
      {isCase ? (
        // Keep the printed artwork inside the viewport and the plastic case outside it.
        <div className={`absolute inset-x-0 top-0 overflow-hidden ${item.image.credit ? "bottom-10" : "bottom-0"}`}>
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(min-width: 640px) 230px, 125vw"
            className="object-cover object-[50%_40%] -translate-x-[3.5%] -translate-y-[8%] scale-[1.24]"
          />
          <Develop />
        </div>
      ) : item.image.src ? (
        <>
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(min-width: 640px) 180px, calc(100vw - 32px)"
            className={[
              "transition-transform duration-300",
              item.image.zoom
                ? "scale-[1.34] object-cover group-hover:scale-[1.38]"
                : item.category === "artist"
                ? "object-cover group-hover:scale-[1.03]"
                : item.image.fit === "contain"
                  ? "object-contain p-4 group-hover:scale-[1.03]"
                  : "object-cover group-hover:scale-[1.03]",
            ].join(" ")}
            referrerPolicy="no-referrer"
          />
          <Develop />
        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-[rgb(var(--line)/0.025)] p-5 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--accent))]">
            <CategoryIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[rgb(var(--accent))]">
              尚無封面
            </div>
            <div className="mt-1 text-sm text-[rgb(var(--muted))]">
              {item.title}
            </div>
          </div>
        </div>
      )}
      {item.image.credit && (
        <div className="absolute inset-x-0 bottom-0 bg-[rgb(var(--panel))] p-3 text-[11px] leading-4 text-[rgb(var(--muted))]">
          {item.image.credit}
        </div>
      )}
    </div>
  );
  const contentClassName = [
    "flex min-h-full flex-col p-5",
    hasDetail ? "group/review" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const textContent = (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--line))] px-2.5 py-1 text-xs font-medium text-[rgb(var(--text))]",
            category.tone,
          ].join(" ")}
        >
          <CategoryIcon className="h-3.5 w-3.5" />
          {category.label}
        </span>
        {item.year && (
          <span className="rounded-full border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] px-2.5 py-1 text-xs text-[rgb(var(--muted))]">
            {item.year}
          </span>
        )}
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--line))] px-2.5 py-1 text-xs font-medium",
            status.className,
          ].join(" ")}
        >
          {StatusIcon && <StatusIcon className="h-3.5 w-3.5" />}
          {status.label}
        </span>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          {item.hasReview && (
            <div className="mb-2 inline-flex rounded-md bg-[rgb(var(--accent)/0.10)] px-2 py-1 text-xs font-bold text-[rgb(var(--accent))]">
              評論
            </div>
          )}
          <h2
            className={[
              "text-xl font-bold leading-snug text-[rgb(var(--text))] transition-colors",
              hasDetail ? "group-hover/review:text-[rgb(var(--accent))]" : "",
            ].join(" ")}
          >
            {item.hasReview ? `評論：${item.title}` : item.title}
          </h2>
          {item.subtitle && (
            <p className="mt-1 text-sm text-[rgb(var(--muted))]">
              {item.subtitle}
            </p>
          )}
        </div>
        {hasDetail && (
          <div
            aria-hidden="true"
            className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--muted))] transition-colors group-hover/review:border-[rgb(var(--accent)/0.28)] group-hover/review:text-[rgb(var(--accent))]"
          >
            <ArrowUpRight className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Rating rating={item.rating} />
        {item.category === "movie" && (
          <ImdbRating rating={item.imdbRating} />
        )}
        {item.rating !== null && (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[rgb(var(--accent))]">
            <RecommendationIcon className="h-4 w-4" />
            {recommendation.label}
          </div>
        )}
      </div>

      {item.note && (
        <p className="mt-4 text-sm leading-7 text-[rgb(var(--muted))]">
          {item.note}
        </p>
      )}

      {item.recommendedWorks.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[rgb(var(--muted))]">
            Recommended
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.recommendedWorks.slice(0, 4).map((work) => (
              <span
                key={work.title}
                className="rounded-md border border-[rgb(var(--accent)/0.16)] bg-[rgb(var(--accent)/0.08)] px-2 py-1 text-xs text-[rgb(var(--accent))]"
              >
                {work.title}
              </span>
            ))}
            {item.recommendedWorks.length > 4 && (
              <span className="rounded-md border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] px-2 py-1 text-xs text-[rgb(var(--muted))]">
                +{item.recommendedWorks.length - 4}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {item.tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md bg-[rgb(var(--line)/0.06)] px-2 py-1 text-xs text-[rgb(var(--muted))]"
          >
            <Tags className="h-3 w-3" />
            {tag}
          </span>
        ))}
      </div>
    </>
  );

  return (
    <article
      id={`item-${item.slug}`}
      style={{ scrollMarginTop: "7rem" }}
      className={[
        "overflow-hidden rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.84)] shadow-[0_18px_60px_rgba(90,76,55,0.07)] transition-colors",
        hasDetail
          ? "hover:border-[rgb(var(--accent)/0.28)] hover:bg-[rgb(var(--panel))]"
          : "",
      ].join(" ")}
    >
      <div className="grid gap-0 sm:grid-cols-[180px_minmax(0,1fr)]">
        {item.image.source ? (
          <a
            href={item.image.source}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open image source for ${item.title}`}
          >
            {imageBlock}
          </a>
        ) : (
          imageBlock
        )}

        {hasDetail ? (
          <Link
            href={`/library/${item.category}/${item.slug}`}
            className={contentClassName}
          >
            {textContent}
          </Link>
        ) : (
          <div className={contentClassName}>{textContent}</div>
        )}
      </div>
    </article>
  );
}

export default function LibraryCategoryClient({
  category,
  items,
}: {
  category: LibraryCategoryInfo;
  items: LibraryItem[];
}) {
  const [params, updateQueryParams] = useQueryParams();
  const results = React.useRef<HTMLElement>(null);
  const previousCardTops = React.useRef<Map<string, number> | null>(null);
  const queryString = params.toString();
  const query = params.get("q") ?? "";
  const recommendation = recommendationOptions.find(option => option.value === params.get("recommendation"))?.value ?? "all";
  const status = statusOptions.find(option => option.value === params.get("status"))?.value ?? "all";
  const sort = sortOptions.find(option => option.value === params.get("sort"))?.value ?? "rating";

  function update(values: Record<string, string | null>) {
    const changesFilter = Object.entries(values).some(([key, value]) => params.get(key) !== (value || null));
    const list = results.current;
    if (changesFilter && list && window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      const listTop = list.getBoundingClientRect().top;
      // Measure the current visual positions so another filter change can interrupt a move.
      previousCardTops.current = new Map(Array.from(list.children, (card) => [
        card.id, card.getBoundingClientRect().top - listTop,
      ]));
    }
    updateQueryParams(values);
  }

  const setQuery = (value: string) => update({ q: value });
  const setRecommendation = (value: RecommendationFilter) => update({ recommendation: value === "all" ? null : value });
  const setStatus = (value: StatusFilter) => update({ status: value === "all" ? null : value });
  const setSort = (value: SortMode) => update({ sort: value === "rating" ? null : value });
  const CategoryIcon = categoryMeta[category.id].Icon;

  const filteredItems = React.useMemo(() => {
    const terms = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return [...items]
      .filter((item) => {
        if (recommendation !== "all" && item.recommendation !== recommendation) {
          return false;
        }
        if (status !== "all" && item.status !== status) return false;
        return includesTerm(item, terms);
      })
      .sort((a, b) => {
        if (sort === "rating") return ratingValue(b) - ratingValue(a);
        if (sort === "year") return (b.year ?? "").localeCompare(a.year ?? "");
        return a.title.localeCompare(b.title);
      });
  }, [items, query, recommendation, sort, status]);

  React.useLayoutEffect(() => {
    const previous = previousCardTops.current;
    previousCardTops.current = null;
    const list = results.current;
    if (!previous || !list || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;

    const listTop = list.getBoundingClientRect().top;
    const viewportHeight = window.innerHeight;
    const moves = Array.from(list.children).flatMap((card) => {
      const before = previous.get(card.id);
      if (before === undefined) return [];
      const { top, bottom } = card.getBoundingClientRect();
      const offset = before - (top - listTop);
      if (Math.abs(offset) < 1 || bottom < 0 || top > viewportHeight) return [];

      const visibleBefore = top + offset < viewportHeight && bottom + offset > 0;
      // A card coming from offscreen enters near its destination.
      return [{ card, offset: visibleBefore ? offset : Math.sign(offset) * 20, opacity: visibleBefore ? 1 : 0.65 }];
    });
    const animations = moves.map(({ card, offset, opacity }) => card.animate?.(
      [{ transform: `translateY(${offset}px)`, opacity }, { transform: "translateY(0)", opacity: 1 }],
      { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    ));
    return () => { for (const animation of animations) animation?.cancel(); };
  }, [queryString]);

  const resetFilters = () => {
    update({ q: null, recommendation: null, status: null, sort: null });
  };
  const hasActiveFilters =
    query.trim() !== "" ||
    recommendation !== "all" ||
    status !== "all" ||
    sort !== "rating";

  return (
    <div className="space-y-6">
      <section className="reading-header rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.88)] p-5 shadow-[0_22px_70px_rgb(var(--line)/0.10)] sm:p-7">
        <Link
          href="/library"
          className="mb-5 inline-flex items-center gap-2 text-sm text-[rgb(var(--muted))] transition-colors hover:text-[rgb(var(--accent))]"
        >
          <ArrowLeft className="h-4 w-4" />
          Library
        </Link>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[rgb(var(--accent)/0.22)] bg-[rgb(var(--accent)/0.10)] px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[rgb(var(--accent))]">
          <CategoryIcon className="h-3.5 w-3.5" />
          {category.label}
        </div>
        <h1 className="site-page-title font-serif text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
          <TypeTitle name={category.label} text={category.title}/>
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-8 text-[rgb(var(--muted))]">
          {category.description}
        </p>
      </section>

      <section className="rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.86)] p-4 shadow-[0_18px_60px_rgb(var(--line)/0.08)] sm:p-5">
        <label className="flex items-center gap-3 rounded-xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] px-4 py-3">
          <Search className="h-5 w-5 flex-shrink-0 text-[rgb(var(--muted))]" />
          <input
            aria-label="搜尋收藏"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜尋標題、標籤或一句心得..."
            className="w-full bg-transparent text-base text-[rgb(var(--text))] outline-none placeholder:text-[rgb(var(--muted))]"
          />
          {query && (
            <button
              type="button"
              aria-label="清除搜尋"
              onClick={() => setQuery("")}
              className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg text-[rgb(var(--muted))] transition-colors hover:bg-[rgb(var(--line)/0.06)] hover:text-[rgb(var(--text))]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </label>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <FilterGroup
            label="推薦"
            options={recommendationOptions}
            value={recommendation}
            onChange={setRecommendation}
          />
          <FilterGroup
            label="狀態"
            options={statusOptions.filter(option => option.value === "all" || items.some(item => item.status === option.value))}
            value={status}
            onChange={setStatus}
          />
          <FilterGroup
            label="排序"
            options={sortOptions}
            value={sort}
            onChange={setSort}
          />
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-[rgb(var(--muted))]">
          {filteredItems.length} 件收藏
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 self-start rounded-full border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] px-3 py-1.5 text-sm text-[rgb(var(--muted))] transition-colors hover:border-[rgb(var(--accent)/0.24)] hover:text-[rgb(var(--accent))] sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清除篩選
          </button>
        )}
      </div>

      {filteredItems.length > 0 ? (
        <section ref={results} className="grid gap-4">
          {filteredItems.map((item) => (
            <LibraryCard key={item.id} item={item} />
          ))}
        </section>
      ) : (
        <section className="rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.82)] p-8 text-center shadow-[0_18px_60px_rgba(90,76,55,0.07)]">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] text-[rgb(var(--accent))]">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-xl font-bold">沒有符合的收藏</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[rgb(var(--muted))]">
            目前沒有符合條件的收藏。
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-[rgb(var(--accent)/0.24)] bg-[rgb(var(--accent)/0.12)] px-4 py-2 text-sm font-medium text-[rgb(var(--accent))] transition-colors hover:bg-[rgb(var(--accent)/0.16)]"
          >
            <RotateCcw className="h-4 w-4" />
            清除篩選
          </button>
        </section>
      )}
    </div>
  );
}
