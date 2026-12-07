import { Github, Reply, Undo2 } from "lucide-react";
import type { CommentMessage } from "../lib/comments-client";
import CommentFeedback from "./CommentFeedback";
import { normalizeAuthorWebsite } from "../../comments-server/shared/author-website.mjs";

const actionClass =
  "inline-flex min-h-11 items-center gap-1.5 text-sm text-[rgb(var(--muted))] hover:text-[rgb(var(--accent))] disabled:opacity-50";

export default function CommentThread({
  message,
  childrenByParent,
  byId,
  onReply,
  sent,
  busy,
  withdrawal,
  depth = 0,
}: {
  message: CommentMessage;
  childrenByParent: Map<number, CommentMessage[]>;
  byId: Map<number, CommentMessage>;
  onReply: (message: CommentMessage) => void;
  sent: { id: number; notice: string } | null;
  busy: boolean;
  withdrawal: {
    ownerId: number | null;
    pendingId: number | null;
    error: { id: number; message: string } | null;
    disabled: boolean;
    request: (message: CommentMessage) => Promise<void>;
  };
  depth?: number;
}) {
  const authorWebsite = normalizeAuthorWebsite(message.authorWebsite).value;
  const canWithdraw =
    withdrawal.ownerId !== null && withdrawal.ownerId === message.githubId;
  const isWithdrawn = Boolean(message.deleted && message.withdrawn);
  const withdrawalLabelId = `comment-${message.id}-withdrawn`;
  const metadata = (
    <>
      <time
        dateTime={message.createdAt}
        className="text-xs text-[rgb(var(--muted))]"
      >
        {new Date(message.createdAt).toLocaleString("zh-TW", {
          timeZone: "Asia/Taipei",
          hour12: false,
        })}
      </time>
      <span className="text-xs text-[rgb(var(--muted))]">#{message.id}</span>
    </>
  );
  return (
    <li
      id={`comment-${message.id}`}
      tabIndex={-1}
      aria-labelledby={isWithdrawn ? withdrawalLabelId : undefined}
      className="scroll-mt-24 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[rgb(var(--accent))]"
    >
      <article className="border-b border-[rgb(var(--line)/0.10)] py-5">
        {sent?.id === message.id && (
          <div className="mb-4">
            <CommentFeedback
              tone="success"
              title={message.replyTo === null ? "留言已送出" : "回覆已送出"}
            >
              {sent.notice}
            </CommentFeedback>
          </div>
        )}
        {isWithdrawn ? (
          <div className="flex items-center gap-3 rounded-md border border-l-4 border-[rgb(var(--accent)/0.45)] border-l-[rgb(var(--accent))] bg-[color-mix(in_srgb,rgb(var(--panel))_88%,rgb(var(--accent)))] px-3 py-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[rgb(var(--accent)/0.17)] text-[rgb(var(--accent))]"
            >
              <Undo2 size={20} />
            </span>
            <div className="min-w-0">
              <p
                id={withdrawalLabelId}
                className="text-base font-bold leading-snug"
              >
                留言已收回
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                {metadata}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {message.githubId && !message.deleted ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://avatars.githubusercontent.com/u/${message.githubId}?v=4&s=64`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--accent)/0.12)] text-sm font-bold text-[rgb(var(--accent))]"
              >
                {message.deleted ? "·" : [...message.name][0]}
              </span>
            )}
            {authorWebsite && !message.deleted ? (
              <a
                href={authorWebsite}
                target="_blank"
                rel="ugc nofollow noopener noreferrer"
                className="break-all text-sm font-semibold underline decoration-[rgb(var(--accent)/0.4)] underline-offset-4 hover:text-[rgb(var(--accent))]"
                aria-label={`${message.name} 的網站（另開分頁）`}
              >
                {message.name}
              </a>
            ) : (
              <span className="break-all text-sm font-semibold">
                {message.deleted ? "留言已刪除" : message.name}
              </span>
            )}
            {metadata}
            {message.githubLogin && !message.deleted && (
              <a
                href={`https://github.com/${message.githubLogin}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[rgb(var(--accent))]"
                aria-label={`GitHub 已驗證帳號 ${message.githubLogin}`}
              >
                <Github size={13} aria-hidden="true" />@{message.githubLogin}
              </a>
            )}
          </div>
        )}
        {message.replyTo !== null && (
          <p className="mt-2 text-xs text-[rgb(var(--muted))]">
            回覆{" "}
            <a
              className="underline underline-offset-4"
              href={`#comment-${message.replyTo}`}
            >
              #{message.replyTo}
              {byId.get(message.replyTo)
                ? ` · ${byId.get(message.replyTo)?.name}`
                : "（可載入更早留言）"}
            </a>
          </p>
        )}
        {!isWithdrawn && (
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 [overflow-wrap:anywhere]">
            {message.deleted ? "這則留言已由管理員刪除。" : message.body}
          </p>
        )}
        {!message.deleted && (
          <div className="mt-2 flex flex-wrap gap-x-4">
            <button
              type="button"
              onClick={() => onReply(message)}
              disabled={busy}
              className={actionClass}
            >
              <Reply size={14} aria-hidden="true" />
              回覆
            </button>
            {canWithdraw && (
              <button
                type="button"
                onClick={() => void withdrawal.request(message)}
                disabled={busy || withdrawal.disabled}
                className={actionClass}
              >
                <Undo2 size={14} aria-hidden="true" />
                {withdrawal.pendingId === message.id ? "收回中…" : "收回留言"}
              </button>
            )}
          </div>
        )}
        {withdrawal.error?.id === message.id && (
          <CommentFeedback tone="error" title="留言收回未完成">
            {withdrawal.error.message}
          </CommentFeedback>
        )}
      </article>
      {Boolean(childrenByParent.get(message.id)?.length) && (
        <ol
          className={
            depth < 3
              ? "ml-3 border-l border-[rgb(var(--line)/0.12)] pl-3 sm:ml-5 sm:pl-5"
              : ""
          }
        >
          {childrenByParent.get(message.id)?.map((child) => (
            <CommentThread
              key={child.id}
              message={child}
              childrenByParent={childrenByParent}
              byId={byId}
              onReply={onReply}
              sent={sent}
              busy={busy}
              withdrawal={withdrawal}
              depth={depth + 1}
            />
          ))}
        </ol>
      )}
    </li>
  );
}
