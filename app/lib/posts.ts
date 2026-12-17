import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import type { Post, PostSeriesMembership } from '../types';

type SeriesInfo = {
  title: string;
  description?: string;
};

export type PostSeries = SeriesInfo & {
  slug: string;
  posts: Post[];
};

const postsDirectory = path.join(process.cwd(), 'content/posts');
const seriesDirectory = path.join(process.cwd(), 'content/series');
const seriesSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const frontmatterOptions = {
  engines: { javascript() { throw new Error('Executable frontmatter is not supported.'); } },
};

function slugify(value: string) {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'post';
}

import { tagToSlug } from './tags';
export { tagToSlug } from './tags';

export function normalizeTag(tag: unknown) {
  if (typeof tag !== 'string') return '';
  const value = tag.trim().replace(/^#+/, '');
  return value ? `#${value}` : '';
}

function normalizeTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeTag).filter(Boolean);
}

function normalizeSeries(value: unknown, seriesOrder: unknown): PostSeriesMembership | undefined {
  const membership = typeof value === 'string' ? { slug: value, order: seriesOrder } : value;
  if (!membership || typeof membership !== 'object') return undefined;

  const { slug, title, order } = membership as Record<string, unknown>;
  if (typeof slug !== 'string' || !seriesSlugPattern.test(slug)) return undefined;
  if (typeof order !== 'number' || !Number.isSafeInteger(order) || order < 1) return undefined;

  return { slug, order, title: typeof title === 'string' ? title.trim() || undefined : undefined };
}

function readSeriesInfo(slug: string): SeriesInfo | undefined {
  if (!seriesSlugPattern.test(slug)) return undefined;

  const file = path.join(seriesDirectory, `${slug}.md`);
  if (!fs.existsSync(file)) return undefined;

  const { data } = matter(fs.readFileSync(file, 'utf8'), frontmatterOptions);
  if (typeof data.title !== 'string' || !data.title.trim()) return undefined;

  const description = typeof data.desc === 'string' ? data.desc.trim() || undefined : undefined;
  return { title: data.title.trim(), description };
}

function visibility(value: unknown) {
  const status = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (status === 'draft' || status === 'private') return 'private';
  return status === 'unlisted' ? 'unlisted' : 'published';
}

export function isUnlisted(post: Post) {
  return visibility(post.status) === 'unlisted';
}

function formatDate(value: unknown) {
  if (!value) return '';

  if (value instanceof Date) {
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
  }

  const str = String(value);
  if (str.includes('GMT') || str.match(/^[A-Z][a-z]{2}\s[A-Z][a-z]{2}\s\d{2}\s\d{4}/)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
  }

  return str;
}

function normalizeBanner(value: unknown) {
  if (!value || typeof value !== 'string') return value;

  const match = value.match(/^\[\[(.*?)\]\]$/);
  if (match) {
    return `/images/${match[1]}`;
  }

  if (!value.startsWith('/')) {
    return `/images/${value}`;
  }

  return value;
}

function excerptMarkdown(value = "", length = 140) {
  const text = value
    .replace(/^::portfolios\{[^}]*\}$/gm, "")
    .replace(/^:::[\w-]*$/gm, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[[^\]]+\]\([^)]+\)/g, (match) => match.replace(/^\[|\]\([^)]+\)$/g, ""))
    .replace(/[#>*_`~|-]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= length) return text;
  return `${text.slice(0, length).trim()}...`;
}

export function getPostDescription(
  post: Pick<Post, "desc" | "content">,
  length = 140
) {
  const desc = post.desc?.trim();
  if (desc) return desc;
  return excerptMarkdown(post.content, length);
}

function readPost(fileName: string): Post {
  const sourceFile = fileName;
  const fileSlug = fileName.replace(/\.md$/, '');
  const fullPath = path.join(postsDirectory, fileName);
  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content } = matter(fileContents, frontmatterOptions);
  const explicitSlug = typeof data.slug === 'string' ? data.slug : '';
  const slug = slugify(explicitSlug || fileSlug);

  return {
    ...(data as Omit<Post, 'sourceFile' | 'slug' | 'content' | 'date'>),
    sourceFile,
    slug,
    content,
    date: formatDate(data.date),
    tags: normalizeTags(data.tags),
    series: normalizeSeries(data.series, data.seriesOrder),
    banner: normalizeBanner(data.banner) as string | undefined,
  };
}

// Only static routes and direct lookups should include unlisted posts.
export function getRoutablePosts(): Post[] {
  // 如果資料夾不存在，回傳空陣列
  if (!fs.existsSync(postsDirectory)) {
    return [];
  }

  const fileNames = fs.readdirSync(postsDirectory);
  const allPostsData = fileNames
    .filter((fileName) => fileName.endsWith('.md'))
    .map(readPost)
    .filter((post) => visibility(post.status) !== 'private');

  // 依日期排序
  return allPostsData.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getSortedPostsData(): Post[] {
  return getRoutablePosts().filter(post => !isUnlisted(post));
}

export function getPostBySlug(slug: string): Post | undefined {
  return getRoutablePosts().find((post) => post.slug === slug);
}

function groupSeries(posts: Post[], includeUnlisted: boolean): PostSeries[] {
  const groups = new Map<string, { post: Post; series: PostSeriesMembership }[]>();

  for (const post of posts) {
    const { series } = post;
    if (!series || visibility(post.status) === 'private') continue;
    if (!includeUnlisted && isUnlisted(post)) continue;

    const group = groups.get(series.slug);
    if (group) group.push({ post, series });
    else groups.set(series.slug, [{ post, series }]);
  }

  const publishedSeries: PostSeries[] = [];
  for (const [slug, group] of groups) {
    // A public series must never link to a hidden member. A fully unlisted
    // series keeps its own link-only index and previous/next navigation.
    const listed = group.filter(({ post }) => !isUnlisted(post));
    const members = listed.length ? listed : group;
    members.sort((a, b) => a.series.order - b.series.order || a.post.slug.localeCompare(b.post.slug));
    const info = readSeriesInfo(slug);
    // Older posts can still supply the title when there is no series file.
    const title = info?.title ?? members.find(({ series }) => series.title)?.series.title;
    if (title) publishedSeries.push({ slug, title, description: info?.description, posts: members.map(({ post }) => post) });
  }

  return publishedSeries.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hant') || a.slug.localeCompare(b.slug));
}

export function getPostSeries(posts = getSortedPostsData()) {
  return groupSeries(posts, false);
}

export function getRoutableSeries(posts = getRoutablePosts()) {
  return groupSeries(posts, true);
}

export function getPostSeriesBySlug(slug: string, posts?: Post[]) {
  return getRoutableSeries(posts).find((series) => series.slug === slug);
}

export function getAllTags() {
  const counts = new Map<string, number>();

  for (const post of getSortedPostsData()) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, slug: tagToSlug(tag), count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function getTagBySlug(slug: string) {
  return getAllTags().find((tag) => tag.slug === slug);
}

export function getPostsByTagSlug(slug: string) {
  return getSortedPostsData().filter((post) =>
    post.tags.some((tag) => tagToSlug(tag) === slug)
  );
}
