import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import type { PostSeries } from "../lib/posts";

export default function SeriesReadingNav({ series, currentIndex }: { series: PostSeries; currentIndex: number }) {
  const href = `/blog/series/${series.slug}/`;
  const label = (
    <>
      <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-[rgb(var(--accent))]" />
      <span className="min-w-0 flex-1 text-balance break-words font-semibold">{series.title}</span>
    </>
  );

  return (
    <nav aria-label="本系列篇目" data-print-hide className="mt-5 rounded-xl border border-[rgb(var(--line)/0.14)] bg-[rgb(var(--panel)/0.75)] text-sm">
      {series.posts.length === 1 ? (
        <Link href={href} className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 hover:text-[rgb(var(--accent))] sm:px-4">
          {label}
          <span className="shrink-0 text-[rgb(var(--muted))]">第 1 篇</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[rgb(var(--muted))]" />
        </Link>
      ) : (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 hover:text-[rgb(var(--accent))] sm:gap-3 sm:px-4 [&::-webkit-details-marker]:hidden">
            {label}
            <span className="shrink-0 tabular-nums text-[rgb(var(--muted))]">第 {currentIndex + 1}／{series.posts.length} 篇</span>
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[rgb(var(--muted))] group-open:rotate-180" />
          </summary>
          <div className="border-t border-[rgb(var(--line)/0.12)] p-2">
            <ol role="list" className="max-h-72 space-y-1 overflow-y-auto p-1">
              {series.posts.map((post, index) => (
                <li key={post.slug}>
                  {index === currentIndex ? (
                    <span aria-current="page" className="flex items-start gap-3 rounded-lg bg-[rgb(var(--accent)/0.1)] px-3 py-2.5 font-semibold text-[rgb(var(--text))]">
                      <span className="shrink-0 tabular-nums">{index + 1}.</span>
                      <span className="min-w-0 flex-1 break-words">{post.title}</span>
                      <span className="shrink-0 text-xs leading-5 text-[rgb(var(--accent))]">目前閱讀</span>
                    </span>
                  ) : (
                    <Link href={`/blog/${post.slug}/`} className="flex min-h-11 items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-[rgb(var(--line)/0.05)] hover:text-[rgb(var(--accent))]">
                      <span className="shrink-0 tabular-nums text-[rgb(var(--muted))]">{index + 1}.</span>
                      <span className="min-w-0 break-words">{post.title}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ol>
            <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-medium text-[rgb(var(--accent))] hover:underline">
              查看系列總覽 <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </details>
      )}
    </nav>
  );
}
