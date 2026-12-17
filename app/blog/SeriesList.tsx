import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import type { PostSeries } from "../lib/posts";

export default function SeriesList({ seriesList }: { seriesList: PostSeries[] }) {
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {seriesList.map((series) => (
        <li key={series.slug}>
          <Link href={`/blog/series/${series.slug}/`} className="group flex h-full items-center gap-3 rounded-xl border border-[rgb(var(--line)/0.12)] bg-[rgb(var(--panel)/0.8)] px-4 py-3 hover:border-[rgb(var(--accent)/0.32)]">
            <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-[rgb(var(--accent))]" />
            <div className="min-w-0 flex-1 break-words">
              <span className="block font-serif font-bold group-hover:text-[rgb(var(--accent))]">{series.title}</span>
              {series.description && <p className="mt-1 text-sm leading-6 text-[rgb(var(--muted))]">{series.description}</p>}
            </div>
            <span className="shrink-0 text-sm text-[rgb(var(--muted))]">{series.posts.length} 篇</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[rgb(var(--muted))] group-hover:text-[rgb(var(--accent))]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
