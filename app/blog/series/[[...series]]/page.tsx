import InkTitle from "../../../impressions/InkTitle";
import TypeTitle from "../../../components/TypeTitle";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Header from "../../../components/Header";
import ThemeStyles from "../../../components/ThemeStyles";
import { getPostSeries, getPostSeriesBySlug, getRoutableSeries, isUnlisted } from "../../../lib/posts";
import SeriesList from "../../SeriesList";

type PageProps = { params: Promise<{ series?: string[] }> };

export function generateStaticParams() {
  return [{ series: [] }, ...getRoutableSeries().map(({ slug }) => ({ series: [slug] }))];
}

async function resolveSeries(params: PageProps["params"]) {
  const { series: segments = [] } = await params;
  if (segments.length === 0) return undefined;
  if (segments.length !== 1) notFound();

  const series = getPostSeriesBySlug(segments[0]);
  if (!series) notFound();
  return series;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const series = await resolveSeries(params);
  const title = series?.title ?? "系列文章";
  const url = series ? `https://hawks.tw/blog/series/${series.slug}/` : "https://hawks.tw/blog/series/";
  const description = series?.description ?? (series ? `依篇次閱讀 Hawks 的「${series.title}」系列文章。` : "瀏覽 Hawks 部落格的系列文章。");
  return {
    title,
    robots: series?.posts.every(isUnlisted) ? { index: false, follow: false } : undefined,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images: ["/og/default.png"] },
  };
}

export default async function BlogSeriesPage({ params }: PageProps) {
  const series = await resolveSeries(params);
  const seriesList = series ? [] : getPostSeries();

  return (
    <div className="site-shell min-h-screen text-[rgb(var(--text))]">
      <ThemeStyles />
      <Header />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[860px] px-4 py-8 sm:px-6 sm:py-10">
        <Link href={series ? "/blog/series/" : "/blog/"} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[rgb(var(--muted))] hover:text-[rgb(var(--accent))]">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          {series ? "所有系列" : "回到部落格"}
        </Link>

        <section className="rounded-2xl border border-[rgb(var(--line)/0.12)] bg-[rgb(var(--panel)/0.9)] p-5 sm:p-8" aria-labelledby="series-title">
          <h1 id="series-title" className="site-page-title break-words font-serif text-3xl font-bold tracking-tight sm:text-4xl">
            {series ? <InkTitle multiline>{series.title}</InkTitle> : <TypeTitle name="Series" text="系列文章"/>}
          </h1>
          {series?.description && <p className="mt-3 max-w-prose break-words text-sm leading-7 text-[rgb(var(--muted))] sm:text-base">{series.description}</p>}
          {series ? (
            <ol role="list" className="mt-6 divide-y divide-[rgb(var(--line)/0.12)] border-t border-[rgb(var(--line)/0.12)]">
              {series.posts.map((post, index) => (
                <li key={post.slug}>
                  <Link href={`/blog/${post.slug}/`} className="group flex items-start gap-4 rounded-sm py-4 hover:text-[rgb(var(--accent))]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[rgb(var(--muted))]">
                        <span className="font-medium text-[rgb(var(--accent))]">第 {index + 1} 篇</span>
                        {post.date && <time dateTime={post.date}>{post.date}</time>}
                      </div>
                      <h2 className="mt-1.5 break-words font-serif text-xl font-bold leading-snug">{post.title}</h2>
                      {post.desc?.trim() && <p className="mt-2 break-words text-sm leading-6 text-[rgb(var(--muted))]">{post.desc.trim()}</p>}
                    </div>
                    <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[rgb(var(--muted))] group-hover:text-[rgb(var(--accent))]" />
                  </Link>
                </li>
              ))}
            </ol>
          ) : seriesList.length > 0 ? (
            <SeriesList seriesList={seriesList} />
          ) : (
            <p className="mt-4 text-sm text-[rgb(var(--muted))]">目前沒有已發布的系列文章。</p>
          )}
        </section>
      </main>
    </div>
  );
}
