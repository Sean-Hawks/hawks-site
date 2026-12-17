import { optimizedSrc, optimizedSrcSet } from "../../lib/image-loader";
import Link from "next/link";
import { ArrowLeft, FileText, Mic2 } from "lucide-react";
import { getRoutablePosts, getPostBySlug, getPostSeriesBySlug, isUnlisted, tagToSlug } from "../../lib/posts";
import { getSortedTalksData } from "../../lib/talks";
import ThemeStyles from "../../components/ThemeStyles";
import Header from "../../components/Header";
import MarkdownContent from "../../components/MarkdownContent";
import ArticleContents, { ArticleSidebar } from "../../components/ArticleContents";
import { getArticleHeadings } from "../../lib/headings";
import Comments from "../../components/Comments";
import type { Metadata } from "next";
import ArticleActions from "../../components/ArticleActions";
import { excerpt, stripMarkdown } from "../../lib/content";
import { getRelatedTalksForPost } from "../../lib/related";
import SeriesReadingNav from "../SeriesReadingNav";
import BannerCover from "../../components/BannerCover";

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
        <main id="main-content" tabIndex={-1} className={`mx-auto grid grid-cols-1 gap-10 py-8 ${toc.length >= 2 ? "article-layout lg:grid-cols-[240px_minmax(0,1fr)]" : "article-layout article-layout--narrow"}`}>
          <ArticleSidebar headings={toc} />

          <div className="min-w-0">
            <Link
              href="/blog"
              className="group inline-flex items-center gap-2 text-sm text-[rgb(var(--muted))] hover:text-[rgb(var(--accent))] transition-colors mb-6"
            >
              <div className="grid h-8 w-8 place-items-center rounded-lg border border-[rgb(var(--line)/0.10)] bg-[rgb(var(--line)/0.04)] group-hover:bg-[rgb(var(--accent)/0.10)] transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span>回到列表</span>
            </Link>

            <article data-print-article className="overflow-hidden rounded-2xl border border-[rgb(var(--accent)/0.16)] bg-[rgb(var(--panel)/0.90)] shadow-[0_24px_80px_rgba(90,76,55,0.16)]">
              <div className="reading-header border-b border-[rgb(var(--accent)/0.12)] bg-gradient-to-br from-[rgb(var(--panel2)/0.92)] via-[rgb(var(--panel)/0.72)] to-[rgb(var(--accent)/0.06)] p-6 sm:p-10">
                {post.banner && (
                  <div className="relative -mx-6 -mt-6 mb-8 sm:-mx-10 sm:-mt-10 border-b border-[rgb(var(--line)/0.10)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={optimizedSrc(post.banner, 960)}
                      srcSet={optimizedSrcSet(post.banner)}
                      sizes="(min-width: 800px) 780px, 100vw"
                      decoding="async"
                      alt={post.bannerCaption ? "" : post.title}
                      style={{ objectPosition: post.bannerPosition }}
                      className="aspect-[16/9] w-full object-cover sm:aspect-[16/7]"
                    />
                    {post.bannerCaption && <BannerCover caption={post.bannerCaption} />}
                  </div>
                )}

                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[rgb(var(--accent)/0.24)] bg-[rgb(var(--accent)/0.12)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[rgb(var(--accent))]">
                  <FileText className="h-3.5 w-3.5" />
                  Blog
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  {post.tags.map((tag) => unlisted ? (
                    <span key={tag} className="text-xs font-medium text-[rgb(var(--muted))]">{tag}</span>
                  ) : (
                    <Link
                      key={tag}
                      href={`/blog/tag/${tagToSlug(tag)}`}
                      className="text-xs font-medium px-2.5 py-1 rounded-md bg-[rgb(var(--accent)/0.10)] text-[rgb(var(--accent))] transition-colors hover:bg-[rgb(var(--accent)/0.16)]"
                    >
                      {tag}
                    </Link>
                  ))}
                </div>
                
                <h1 className="site-page-title font-serif text-3xl font-bold leading-tight tracking-tight text-[rgb(var(--text))] sm:text-4xl">
                  {post.title}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[rgb(var(--muted))]">
                  <time className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[rgb(var(--muted))] opacity-50"></span>
                    {post.date}
                  </time>
                  <span>{readingMinutes} min read</span>
                </div>
                {series && <SeriesReadingNav series={series} currentIndex={postIndex} />}
              </div>

              <div className="p-6 sm:p-10">
                <div className="article-measure mx-auto">
                  <ArticleContents headings={toc} />
                  <MarkdownContent
                    content={post.content}
                    className={series?.slug === "special-admissions" ? "admissions-prose" : undefined}
                    assetBasePath={`/images/posts/${post.slug}`}
                  />
                </div>
              </div>
              <ArticleActions id={unlisted ? undefined : `post:${post.slug}`} title={post.title} date={post.date} path={`/blog/${post.slug}/`} />
            </article>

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
