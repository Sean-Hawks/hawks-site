import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import type { Post } from "../types";
import type { ArticleHeading } from "../lib/headings";
import { optimizedSrc, optimizedSrcSet } from "../lib/image-loader";
import BannerCover from "./BannerCover";
import ArticleContents, { ArticleSidebar } from "./ArticleContents";
import ArticleActions from "./ArticleActions";
import "./reader.css";

type ReaderProps = Pick<Post, "title" | "date" | "banner" | "bannerPosition" | "bannerCaption"> & {
  archive: "blog" | "talk";
  path: string;
  id?: string;
  headings: ArticleHeading[];
  minutes?: number;
  tags?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
};

export default function ArticleReader({
  archive,
  path,
  id,
  title,
  date,
  minutes,
  banner,
  bannerPosition,
  bannerCaption,
  tags,
  headings,
  extra,
  children,
}: ReaderProps) {
  const cover = banner && (
    <div className="reader-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={optimizedSrc(banner, 1280)}
        srcSet={optimizedSrcSet(banner)}
        sizes={
          archive === "blog"
            ? "(min-width: 1800px) 1320px, (min-width: 1180px) 872px, (min-width: 1024px) calc(100vw - 304px), 100vw"
            : "(min-width: 1380px) 1240px, 90vw"
        }
        decoding="async"
        alt={bannerCaption ? "" : title}
        style={{ objectPosition: bannerPosition }}
      />
      {bannerCaption && <BannerCover caption={bannerCaption} />}
    </div>
  );
  const heading = (
    <h1>
      {title.split(/(?<=[！？，、：｜])/u).map((phrase, i) => (
        <span key={i}>{phrase}</span>
      ))}
    </h1>
  );
  const actions = <ArticleActions id={id} title={title} date={date} path={path} />;
  const content = (
    <>
      <ArticleContents headings={headings} />
      {children}
    </>
  );

  if (archive === "blog") {
    return (
      <div className="reader-body">
        <ArticleSidebar headings={headings} />
        <div>
          <Link href="/blog/" className="post-back">
            <ArrowLeft size={16} aria-hidden="true" />
            回到列表
          </Link>
          <article data-print-article className="reader post-sheet">
            {cover}
            <header className="reading-header">
              <span className="post-label">
                <FileText size={14} aria-hidden="true" />
                Blog
              </span>
              {tags && <div className="reader-tags">{tags}</div>}
              {heading}
              <div className="reader-meta">
                <time dateTime={date}>{date}</time>
                {minutes && <span>{minutes} 分鐘閱讀</span>}
              </div>
              {extra}
            </header>
            <div className="post-copy">
              <div className="article-measure">{content}</div>
            </div>
            {actions}
          </article>
        </div>
      </div>
    );
  }

  return (
    <article data-print-article className="reader">
      <header className="reading-header">
        <div className="reader-meta">
          <Link href="/talk/" data-print-hide>
            <ArrowLeft size={17} aria-hidden="true" />
            Talk
          </Link>
          <time dateTime={date}>{date.replaceAll("-", ".")}</time>
        </div>
        {heading}
        {tags && <div className="reader-tags">{tags}</div>}
        {extra}
      </header>
      {cover}
      <div className="reader-body">
        <ArticleSidebar headings={headings} />
        <div className="article-measure">
          {content}
          {actions}
        </div>
      </div>
    </article>
  );
}
