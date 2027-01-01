/* eslint-disable @next/next/no-img-element */
import { optimizedSrc, optimizedSrcSet } from "../lib/image-loader";
import fs from "fs";
import path from "path";
import React from "react";
import AdmissionPortfolios from "./AdmissionPortfolios";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import { SKIP, visit } from "unist-util-visit";
import type { Plugin } from "unified";
import CopyButton from "./CopyButton";
import ArticleImages from "./ArticleImages";
import { remarkHeadingIds } from "../lib/headings";

type HastNode = {
  type?: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

// 若一個段落「只由圖片組成」（可含換行），回傳其中的圖片清單；否則回傳空陣列。
// 用來把連續多張圖轉成相簿格狀排版，單張則維持大圖，兩者都支援點擊放大。
function imageOnlyParagraph(node: unknown): { src: string; alt: string; title: string }[] {
  const n = node as HastNode | undefined;
  if (!n || !Array.isArray(n.children)) return [];
  const imgs: { src: string; alt: string; title: string }[] = [];
  for (const child of n.children) {
    if (child.type === "element" && child.tagName === "img") {
      const props = child.properties ?? {};
      imgs.push({
        src: typeof props.src === "string" ? props.src : "",
        alt: typeof props.alt === "string" ? props.alt : "",
        title: typeof props.title === "string" ? props.title : "",
      });
    } else if (child.type === "text") {
      if (typeof child.value === "string" && child.value.trim() !== "") return [];
    } else if (child.type === "element" && child.tagName === "br") {
      // 忽略換行
    } else {
      return []; // 段落含其他內容 → 不視為純圖片段落
    }
  }
  return imgs;
}

type Directiveish = {
  type: string;
  name?: string;
  attributes?: Record<string, string>;
  data?: {
    hName?: string;
    hProperties?: Record<string, unknown>;
  };
};

function isDirectiveish(node: unknown): node is Directiveish {
  return typeof node === "object" && node !== null && "type" in node;
}

type MdNode = Directiveish & { value?: string; children?: MdNode[] };

function mdText(node: MdNode): string {
  if (typeof node.value === "string") return node.value;
  return (node.children ?? []).map(mdText).join("");
}

// 逐字稿講者後面接的分隔：全形冒號、半形冒號或全形空格。
const SPEAKER_SEPARATOR = /^\s*[：:　]\s*/;
// 整段被〔…〕或（…）包住的段落，視為作者補充的註記，而不是對話。
const TRANSCRIPT_NOTE = /^\s*(?:〔[^]*〕|（[^]*）)\s*$/;

// 把逐字稿裡的段落分成三種：講者發言、同一講者的接續段落、作者註記，
// 各自加上 class，讓 CSS 排成「左欄講者、右欄內容」的對話版面。
function decorateTranscript(children: MdNode[]) {
  let lastRole: "self" | "other" | null = null;

  for (const child of children) {
    if (child.type === "heading") {
      lastRole = null;
      continue;
    }
    if (child.type !== "paragraph" || child.data?.hName === "summary") continue;

    const parts = child.children ?? [];
    const data = (child.data ??= {});

    if (TRANSCRIPT_NOTE.test(mdText(child))) {
      // 拿掉外層括號，括號的意思改由樣式表達。
      const first = parts[0];
      const last = parts[parts.length - 1];
      if (first?.type === "text" && typeof first.value === "string") {
        first.value = first.value.replace(/^\s*[〔（]/, "");
      }
      if (last?.type === "text" && typeof last.value === "string") {
        last.value = last.value.replace(/[〕）]\s*$/, "");
      }
      data.hProperties = { className: ["transcript-note"] };
      continue;
    }

    const [first, second] = parts;
    const isSpeakerLine =
      first?.type === "strong" &&
      second?.type === "text" &&
      typeof second.value === "string" &&
      SPEAKER_SEPARATOR.test(second.value);

    if (isSpeakerLine) {
      const speaker = mdText(first).trim();
      lastRole = speaker === "Hawks" ? "self" : "other";
      second.value = (second.value as string).replace(SPEAKER_SEPARATOR, "");
      first.data = {
        hName: "span",
        hProperties: { className: ["transcript-speaker"] },
      };
      child.children = [
        first,
        {
          type: "transcriptText",
          data: { hName: "span", hProperties: { className: ["transcript-text"] } },
          children: parts.slice(1),
        },
      ];
      data.hProperties = { className: ["transcript-line", `transcript-${lastRole}`] };
      continue;
    }

    if (lastRole) {
      child.children = [
        {
          type: "transcriptText",
          data: { hName: "span", hProperties: { className: ["transcript-text"] } },
          children: parts,
        },
      ];
      data.hProperties = {
        className: ["transcript-line", "transcript-cont", `transcript-${lastRole}`],
      };
    }
  }
}

const remarkAdmonitions: Plugin = () => {
  return (tree) => {
    visit(tree, (node: unknown, index: number | undefined, parent: unknown) => {
      if (!isDirectiveish(node)) return;

      // remark-directive 會把「2:40」「00:00」的「:40」當成 text directive 吃掉；
      // 名稱以數字開頭的一律還原成原本的文字，讓時間、時間碼正常顯示。
      if (
        node.type === "textDirective" &&
        /^\d/.test(node.name ?? "") &&
        typeof index === "number" &&
        parent &&
        typeof parent === "object" &&
        Array.isArray((parent as { children?: unknown }).children)
      ) {
        const siblings = (parent as { children: unknown[] }).children;
        const label = (node as { children?: unknown[] }).children ?? [];
        siblings.splice(
          index,
          1,
          { type: "text", value: `:${node.name}${label.length ? "[" : ""}` },
          ...label,
          ...(label.length ? [{ type: "text", value: "]" }] : []),
        );
        return SKIP;
      }

      if (
        node.type !== "containerDirective" &&
        node.type !== "leafDirective" &&
        node.type !== "textDirective"
      ) {
        return;
      }

      const data = (node.data ??= {});

      if (node.type === "leafDirective" && node.name === "attribution") {
        data.hName = "footer";
        data.hProperties = { className: ["quote-attribution"] };
        return;
      }

      if (node.type === "textDirective" && node.name === "highlight") {
        data.hName = "mark";
        return;
      }

      if (node.type === "textDirective" && node.name === "enrolled") {
        data.hName = "mark";
        data.hProperties = { className: ["article-enrolled"] };
        return;
      }

      if (node.type === "containerDirective" && node.name === "admissions") {
        data.hName = "div";
        data.hProperties = { className: ["article-resources", "article-admissions"] };
        return;
      }

      if (node.type === "containerDirective" && node.name === "admission-results") {
        data.hName = "div";
        data.hProperties = { className: ["admission-results"] };
        // 窄螢幕把成績移到系組下方，欄名沿用 Markdown 表頭。
        const table = (node as MdNode).children?.find(child => child.type === "table");
        const [header, ...rows] = table?.children ?? [];
        const labels = header?.children?.map(mdText) ?? [];
        for (const row of rows) {
          row.children?.forEach((cell, i) => {
            if (i < 2 || !labels[i]) return;
            const cellData = (cell.data ??= {});
            cellData.hProperties = { ...cellData.hProperties, "data-label": labels[i] };
          });
        }
        return;
      }

      if (node.type === "leafDirective" && node.name === "portfolios") {
        data.hName = "section";
        data.hProperties = { className: ["article-portfolios"], "data-groups": node.attributes?.groups };
        return;
      }

      // :::transcript[標題] → 可收合的 <details>，標題變成 <summary>，適合放很長的逐字稿。
      if (node.type === "containerDirective" && node.name === "transcript") {
        data.hName = "details";
        data.hProperties = {
          ...(data.hProperties ?? {}),
          className: ["article-transcript"],
        };
        const children = (node as { children?: Directiveish[] }).children ?? [];
        const label = children[0] as (Directiveish & { data?: { directiveLabel?: boolean } }) | undefined;
        if (label?.type === "paragraph" && label.data?.directiveLabel) {
          label.data.hName = "summary";
        } else {
          children.unshift({
            type: "paragraph",
            data: { hName: "summary" },
            children: [{ type: "text", value: "展開逐字稿" }],
          } as Directiveish);
        }
        decorateTranscript(children as MdNode[]);
        return;
      }

      const tagName = node.type === "textDirective" ? "span" : "div";

      data.hName = tagName;
      data.hProperties = {
        ...(data.hProperties ?? {}),
        className: node.type === "containerDirective" && node.name === "resources"
          ? ["article-resources"]
          : ["admonition", `admonition-${node.name ?? "note"}`],
      };
    });
  };
};

// 修正：改用 React 原生屬性型別，避免 Parameters<string> 錯誤
type PreProps = React.ComponentPropsWithoutRef<"pre">;
type CodeProps = React.ComponentPropsWithoutRef<"code">;

function textFromChildren(children: React.ReactNode): string {
  return React.Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") {
        return String(child);
      }

      if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
        return textFromChildren(child.props.children);
      }

      return "";
    })
    .join("");
}

type MarkdownVariant = "default" | "talk" | "libraryReview";

function encodeAssetPath(value: string) {
  return value
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function joinPublicPath(basePath: string, fileName: string) {
  const cleanBase = basePath.replace(/\/+$/, "");
  return `${cleanBase}/${encodeAssetPath(fileName)}`;
}

function publicAssetExists(publicPath: string) {
  if (!publicPath.startsWith("/")) return false;
  try {
    return fs.existsSync(
      path.join(process.cwd(), "public", decodeURIComponent(publicPath)),
    );
  } catch {
    return false;
  }
}

function resolveObsidianAsset(fileName: string, assetBasePath?: string) {
  const candidates = [
    assetBasePath ? joinPublicPath(assetBasePath, fileName) : "",
    joinPublicPath("/images", fileName),
  ].filter(Boolean);

  return candidates.find(publicAssetExists) ?? candidates[0] ?? fileName;
}

function transformObsidianEmbeds(content: string, assetBasePath?: string) {
  return content.replace(/!\[\[([^\]]+)\]\]/g, (_match, rawValue: string) => {
    const [rawFileName, rawLabel] = rawValue.split("|");
    const fileName = rawFileName.trim();
    if (!fileName) return _match;

    const label = rawLabel?.trim();
    const alt = label && !/^\d+(x\d+)?$/.test(label) ? label : fileName;
    const src = resolveObsidianAsset(fileName, assetBasePath);

    // Obsidian 圖片即使接在句尾也獨立成段，才能與後續照片合併成相簿。
    return `\n\n![${alt}](${src})\n\n`;
  });
}

// 讓「自成一行的圖片」與文字分段，並把只隔著空行的連續圖片合併成同一段。
// 作者可以維持自然的 Markdown 寫法，前台仍會自動把一串照片轉成緊湊相簿。
function normalizeImageParagraphs(content: string) {
  const lines = content.split("\n");
  const isImg = (l: string) => /^(?:\s*!\[[^\]]*\]\([^)]*\)\s*)+$/.test(l);
  const out: string[] = [];
  let inFence = false;

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;

    const prev = out.length ? out[out.length - 1] : "";
    if (!inFence) {
      if (isImg(line)) {
        let previousContentIndex = out.length - 1;
        while (
          previousContentIndex >= 0 &&
          out[previousContentIndex].trim() === ""
        ) {
          previousContentIndex -= 1;
        }
        const previousContent = previousContentIndex >= 0 ? out[previousContentIndex] : "";

        if (isImg(previousContent)) {
          // 圖片之間即使有空行，也視為同一組相簿。
          out.splice(previousContentIndex + 1);
        } else if (prev !== "") {
          out.push("");
        }
      } else if (line.trim() !== "" && prev !== "" && isImg(prev)) {
        out.push("");
      }
    }
    out.push(line);
  }

  return out.join("\n");
}

export default function MarkdownContent({
  content,
  variant = "default",
  assetBasePath,
  className,
}: {
  content?: string;
  variant?: MarkdownVariant;
  assetBasePath?: string;
  className?: string;
}) {
  const isLibraryReview = variant === "libraryReview";
  const transformedContent = content
    ? normalizeImageParagraphs(transformObsidianEmbeds(content, assetBasePath))
    : "";

  const components: Components = {
    pre: ({ node, className, children, ...props }: PreProps & { node?: unknown }) => {
      void node;
      const codeText = textFromChildren(children);

      return (
        <div className="group relative my-6">
          <CopyButton text={codeText} />
          <pre
            className={[
              "bg-[rgb(var(--line)/0.05)] border border-[rgb(var(--line)/0.10)] p-4 rounded-xl overflow-x-auto m-0",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...props}
          >
            {children}
          </pre>
        </div>
      );
    },

    h1: ({ children, ...props }) => (
      <h1 className="scroll-mt-24 mt-12 mb-6 border-b border-[rgb(var(--line)/0.10)] pb-4 font-serif text-3xl font-extrabold tracking-tight text-[rgb(var(--text))] sm:text-4xl" {...props}>
        {children}
      </h1>
    ),
    h2: ({ children, ...props }) => (
      <h2 className="scroll-mt-24 mt-12 mb-5 border-l-4 border-[rgb(var(--accent))] pl-4 font-serif text-2xl font-bold tracking-tight text-[rgb(var(--text))] sm:text-3xl" {...props}>
        {children}
      </h2>
    ),
    h3: ({ children, ...props }) => (
      <h3 className="scroll-mt-24 mt-8 mb-3 font-serif text-xl font-bold tracking-tight text-[rgb(var(--text))] sm:text-2xl" {...props}>
        {children}
      </h3>
    ),
    h4: ({ children, ...props }) => (
      <h4 className="scroll-mt-24 text-lg sm:text-xl font-bold mt-6 mb-2 text-[rgb(var(--text))]" {...props}>
        {children}
      </h4>
    ),

    section: ({ node, className, ...props }) => {
      const groups = node?.properties["data-groups"];
      if (className === "article-portfolios" && typeof groups === "string") {
        return <AdmissionPortfolios groups={groups} />;
      }
      return <section className={className} {...props} />;
    },

    // 避免 p 內塞進 block element（admonition/pre 等）造成 DOM repair
    p: ({ node, children, ...props }: React.ComponentPropsWithoutRef<"p"> & { node?: unknown }) => {
      // 所有文章與近況的連續照片均使用四格相簿。
      {
        const imgs = imageOnlyParagraph(node);
        if (imgs.length > 0) {
          return <ArticleImages images={imgs} />;
        }
      }

      const paragraphClass = isLibraryReview
        ? "my-4 rounded-xl border border-[rgb(var(--line)/0.08)] bg-[rgb(var(--panel2)/0.34)] px-4 py-3 text-base leading-8 text-[rgb(var(--text)/0.92)] shadow-[0_10px_30px_rgba(90,76,55,0.06)] sm:px-5 sm:py-4 sm:text-base"
        : "reader-paragraph my-5 leading-8 text-[rgb(var(--text)/0.84)] text-base sm:text-base";

      return (
        <div className={paragraphClass} {...props}>
          {children}
        </div>
      );
    },

    ul: (props) => (
      <ul className="list-disc list-outside my-6 ps-7 space-y-2 text-[rgb(var(--muted))] marker:text-[rgb(var(--accent))]" {...props} />
    ),
    ol: (props) => (
      <ol className="list-decimal list-outside my-6 ps-7 space-y-2 text-[rgb(var(--muted))] marker:text-[rgb(var(--accent))]" {...props} />
    ),
    li: (props) => <li className="ps-1" {...props} />,
    a: ({ href, ...props }) => {
      const newTab = typeof href === "string" && /^https?:\/\//.test(href);
      return (
        <a
          href={href}
          target={newTab ? "_blank" : undefined}
          rel={newTab ? "noopener noreferrer" : undefined}
          className="text-[rgb(var(--accent))] font-medium no-underline hover:underline decoration-2 underline-offset-2 transition-all hover:opacity-75"
          {...props}
        />
      );
    },
    blockquote: (props) => (
      <blockquote className="border-l-4 border-[rgb(var(--accent))] bg-[rgb(var(--accent)/0.08)] py-4 px-6 my-8 rounded-r-xl text-[rgb(var(--muted))] italic font-medium" {...props} />
    ),
    hr: (props) => <hr className="border-[rgb(var(--line)/0.10)] my-8" {...props} />,

    code: ({ node, className, children, ...props }: CodeProps & { node?: unknown }) => {
      void node;

      return (
        <code
          className={[
            "text-[rgb(var(--accent))] bg-[rgb(var(--accent)/0.10)] px-1.5 py-0.5 rounded text-sm font-mono border border-[rgb(var(--accent)/0.18)]",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...props}
        >
          {children}
        </code>
      );
    },

    img: ({ title, alt, src, ...props }) => {
      const imageSrc = typeof src === "string" ? src : "";
      const imageTitle = typeof title === "string" ? title : "";
      const size = /(?:^|\s)size=(small|medium|wide)(?:\s|$)/.exec(imageTitle)?.[1];
      const widthClass =
        size === "small"
          ? "max-w-[560px]"
          : size === "wide"
            ? "max-w-none"
            : "max-w-[760px]";

      return (
        <figure className={["my-10 mx-auto", widthClass].join(" ")}>
          <img
            className="rounded-xl border border-[rgb(var(--line)/0.12)] w-full h-auto object-contain shadow-lg"
            alt={alt ?? ""}
            src={optimizedSrc(imageSrc, 960)}
            srcSet={optimizedSrcSet(imageSrc)}
            sizes="(min-width: 800px) 760px, 100vw"
            loading="lazy"
            decoding="async"
            {...props}
          />
          {alt && (
            <figcaption className="mt-3 text-center text-sm text-[rgb(var(--muted))] opacity-70">
              {alt}
            </figcaption>
          )}
        </figure>
      );
    },

    table: ({ node, ...props }) => {
      void node;
      return (
        <div className="article-table-scroll overflow-x-auto" tabIndex={0}>
          <table className="article-table" {...props} />
        </div>
      );
    },
    th: ({ node, ...props }) => {
      void node;
      return <th scope="col" {...props} />;
    },
  };

  return (
    <div
      className={[
        "article-prose min-w-0 max-w-none break-words text-[rgb(var(--text))]",
        isLibraryReview ? "library-review-prose" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {transformedContent ? (
        <ReactMarkdown
          remarkPlugins={[
            remarkGfm,
            remarkDirective,
            remarkHeadingIds,
            remarkAdmonitions,
          ]}
          components={components}
        >
          {transformedContent}
        </ReactMarkdown>
      ) : (
        <div className="text-[rgb(var(--muted))]">內容待補充...</div>
      )}
    </div>
  );
}
