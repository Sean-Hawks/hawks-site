import ArticleReader from "../../components/ArticleReader";
import Link from "next/link";
import { ArrowLeft, Mic2 } from "lucide-react";
import { getRoutablePosts, getPostBySlug, getPostSeriesBySlug, isUnlisted, tagToSlug } from "../../lib/posts";
import { getSortedTalksData } from "../../lib/talks";
import ThemeStyles from "../../components/ThemeStyles";
import Header from "../../components/Header";
import MarkdownContent from "../../components/MarkdownContent";
import { getArticleHeadings } from "../../lib/headings";
import Comments from "../../components/Comments";
import type { Metadata } from "next";
import { excerpt, stripMarkdown } from "../../lib/content";
import { getRelatedTalksForPost } from "../../lib/related";
import SeriesReadingNav from "../SeriesReadingNav";

export async function generateStaticParams() {
  const posts = getRoutablePosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

// Next.js 15: params is a Promise
type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  const title = post ? post.title : "文章未找到";
  const description = post?.desc ?? "Hawks 的個人網站與部落格";
  const url = post ? `https://hawks.tw/blog/${post.slug}/` : "https://hawks.tw/blog/";
  const image = post?.ogImage || (post ? `/og/blog-${post.slug}.png` : "/og/default.png");

  return {
    title,
    robots: post && isUnlisted(post) ? { index: false, follow: false } : undefined,
    description,
    keywords: post?.tags,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "article",
      url,
      title,
      description,
      siteName: "hawks.tw",
      publishedTime: post?.date,
      tags: post?.tags,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params;
  const posts = getRoutablePosts();
  const post = posts.find((item) => item.slug === slug);
  const talks = getSortedTalksData();
  const unlisted = post && isUnlisted(post);
  const group = post?.series ? getPostSeriesBySlug(post.series.slug, posts) : undefined;
  const series = group?.posts.some(item => item.slug === slug) ? group : undefined;
  const readingOrder = series?.posts ?? posts.filter(item => !isUnlisted(item));
  const postIndex = readingOrder.findIndex((item) => item.slug === slug);
  const nextOffset = series ? 1 : -1;
  const previousPost = postIndex >= 0 ? readingOrder[postIndex - nextOffset] : undefined;
  const nextPost = postIndex >= 0 ? readingOrder[postIndex + nextOffset] : undefined;
  // 收合的 :::transcript 逐字稿屬於附錄，不算進閱讀時間。
  const readableContent = (post?.content ?? "").replace(/^:::transcript[^\n]*\n[\s\S]*?^:::[ \t]*$/gm, "");
  const readingMinutes = Math.max(1, Math.ceil(stripMarkdown(readableContent).length / 500));
  const relatedTalks = post ? getRelatedTalksForPost(post, talks) : [];
  const toc = getArticleHeadings(post?.content);

  if (!post) {
    return (
      <div className="site-shell min-h-screen text-[rgb(var(--text))]">
        <ThemeStyles />
        <Header />
        <main id="main-content" tabIndex={-1} className="p-6 max-w-2xl mx-auto">
          <h1 className="site-page-title font-serif text-2xl font-bold tracking-tight">文章未找到</h1>
          <Link href="/blog" className="mt-4 text-[rgb(var(--accent))] hover:underline inline-flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            回到 Blog
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="site-shell min-h-screen text-[rgb(var(--text))]">
      <ThemeStyles />
      <Header />

      <div className="w-full px-4 sm:px-3">
        <main id="main-content" tabIndex={-1} className="reader-page blog-reader mx-auto py-8">
          <ArticleReader
            archive="blog"
            path={`/blog/${post.slug}/`}
            id={unlisted ? undefined : `post:${post.slug}`}
            title={post.title}
            date={post.date}
            minutes={readingMinutes}
            banner={post.banner}
            bannerPosition={post.bannerPosition}
            bannerCaption={post.bannerCaption}
            headings={toc}
            tags={post.tags.length ? post.tags.map(tag => unlisted ? (
              <span key={tag}>{tag}</span>
            ) : (
              <Link key={tag} href={`/blog/tag/${tagToSlug(tag)}/`}>{tag}</Link>
            )) : null}
            extra={series && <SeriesReadingNav series={series} currentIndex={postIndex} />}
          >
            <MarkdownContent
              content={post.content}
              className={series?.slug === "special-admissions" ? "admissions-prose" : undefined}
              assetBasePath={`/images/posts/${post.slug}`}
            />
          </ArticleReader>
          <div className="reader-after">

            {(series || previousPost || nextPost) && (
              <nav aria-label={series ? "系列文章導覽" : "文章導覽"} className="mt-6 grid gap-3 sm:grid-cols-2">
                {previousPost && (
                  <Link
                    href={`/blog/${previousPost.slug}/`}
                    rel="prev"
                    className="rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.78)] p-5 transition-colors hover:border-[rgb(var(--accent)/0.28)] hover:bg-[rgb(var(--panel))]"
                  >
                    <div className="text-xs font-bold tracking-wider text-[rgb(var(--muted))]">{series ? "系列上一篇" : "上一篇"}</div>
                    <div className="mt-2 font-bold">{previousPost.title}</div>
                  </Link>
                )}
                {nextPost && (
                  <Link
                    href={`/blog/${nextPost.slug}/`}
                    rel="next"
                    className="rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.78)] p-5 text-right transition-colors hover:border-[rgb(var(--accent)/0.28)] hover:bg-[rgb(var(--panel))] sm:col-start-2"
                  >
                    <div className="text-xs font-bold tracking-wider text-[rgb(var(--muted))]">{series ? "系列下一篇" : "下一篇"}</div>
                    <div className="mt-2 font-bold">{nextPost.title}</div>
                  </Link>
                )}
                {series && (
                  <Link href={`/blog/series/${series.slug}/`} className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-[rgb(var(--accent))] hover:underline sm:col-span-2">
                    回到系列目錄
                  </Link>
                )}
              </nav>
            )}

            {relatedTalks.length > 0 && (
              <section className="mt-6 rounded-2xl border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--panel)/0.78)] p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Mic2 className="h-4 w-4 text-[rgb(var(--accent))]" />
                  <h2 className="font-bold">Related Talks</h2>
                </div>
                <div className="grid gap-3">
                  {relatedTalks.map((talk) => (
                    <Link
                      key={talk.id}
                      href={`/talk/${talk.id}`}
                      className="group rounded-xl border border-[rgb(var(--line)/0.08)] bg-[rgb(var(--line)/0.025)] p-4 transition-colors hover:border-[rgb(var(--accent)/0.24)] hover:bg-[rgb(var(--line)/0.045)]"
                    >
                      <div className="text-xs text-[rgb(var(--muted))]">{talk.date}</div>
                      <div className="mt-1 font-bold transition-colors group-hover:text-[rgb(var(--accent))]">{talk.title}</div>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-[rgb(var(--muted))]">{excerpt(talk.desc, 100)}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <Comments />
          </div>
        </main>

        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-8 text-xs text-[rgb(var(--muted))] text-center">
          <div className="opacity-70">
            © {new Date().getFullYear()} Hawks • made to feel like a profile, not a resume.
          </div>
        </footer>
      </div>
    </div>
  );
}
