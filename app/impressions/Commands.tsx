"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, X, CornerDownLeft } from "lucide-react";
import { consoleCommands, isConsoleCommandShortcut } from "../lib/console-commands";
import { replayEvent } from "./Terminal";
import s from "./edition.module.css";

export default function Commands({
  panel,
  home = false,
  toggle,
}: {
  panel: RefObject<HTMLDialogElement | null>;
  home?: boolean;
  toggle: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const actions = [
    { name: "now", label: "最近的我", href: "/now/" },
    ...consoleCommands("")
      .filter((x) => !home || x.id !== "home")
      .map(({ id, label, href }) => ({ name: id, label, href })),
    { name: "journal", label: "最近寫的", href: home ? "#journal" : "/#journal" },
    { name: "blogroll", label: "部落卷", href: "/blogroll/" },
    { name: "subscribe", label: "訂閱更新", href: "/subscribe/" },
    { name: "contact", label: "聯絡我", href: "/contact/" },
    { name: "search-page", label: "全站搜尋", href: "/search/" },
    { name: "theme", label: "切換深淺色", href: "" },
    ...(home ? [{ name: "intro", label: "重播開場", href: "" }] : []),
  ];
  const term = query
    .trim()
    .toLowerCase()
    .replace(/^(cd|open)\s+/, "")
    .replace(/^~?\//, "")
    .replace(/\/$/, "");
  const results = actions.filter((item) => (item.name + " " + item.label).toLowerCase().includes(term));
  if (term)
    results.push({
      name: "search",
      label: "搜尋「" + query.trim() + "」",
      href: "/search/?q=" + encodeURIComponent(query.trim()),
    });
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      const dialog = panel.current;
      if (
        !dialog ||
        dialog.closest("[inert]") ||
        e.defaultPrevented ||
        e.isComposing ||
        e.repeat ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        (e.target as HTMLElement)?.closest?.(
          "input,textarea,select,[contenteditable=true],.header-navigation-panel",
        )
      )
        return;
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
      if (isConsoleCommandShortcut(e) || (plain && e.key === "/")) {
        e.preventDefault();
        dialog.showModal();
      }
    }
    const el = panel.current!;
    const focus = () => {
      if (el.open) input.current?.focus();
    };
    el.addEventListener("toggle", focus);
    window.addEventListener("keydown", keyboard);
    return () => {
      window.removeEventListener("keydown", keyboard);
      el.removeEventListener("toggle", focus);
    };
  }, [panel]);
  function run(item: (typeof actions)[number]) {
    panel.current?.close();
    if (item.name === "theme") toggle();
    else if (item.name === "intro") window.dispatchEvent(new Event(replayEvent));
    else if (item.href.startsWith("#")) document.querySelector(item.href)?.scrollIntoView();
    else router.push(item.href);
  }
  return (
    <dialog
      ref={panel}
      className={s.command}
      aria-label="指令列"
      onClose={() => {
        setQuery("");
        setIndex(0);
      }}
      onClick={(e) => {
        if (e.target === panel.current) panel.current?.close();
      }}
    >
      <div>
        <header>
          <span>~/commands</span>
          <button onClick={() => panel.current?.close()} aria-label="關閉指令列">
            Esc <X size={15} />
          </button>
        </header>
        <label>
          <b>❯</b>
          <input
            ref={input}
            autoComplete="off"
            placeholder="輸入指令或搜尋全站…"
            aria-label="輸入指令或搜尋全站"
            role="combobox"
            aria-expanded="true"
            aria-controls="destinations"
            aria-activedescendant={"cmd-" + index}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
              document.getElementById("destinations")?.scrollTo(0, 0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                run(results[index]);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
                setIndex(next);
                document.getElementById("cmd-" + next)?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
        </label>
        <div role="listbox" aria-label="指令" id="destinations">
          {results.map((item, i) => (
            <button
              type="button"
              role="option"
              tabIndex={-1}
              key={item.name}
              aria-selected={i === index}
              id={"cmd-" + i}
              onClick={() => run(item)}
            >
              <b>{item.name}</b>
              <span>{item.label}</span>
              {i === index ? <CornerDownLeft size={16} /> : <ArrowUpRight size={15} />}
            </button>
          ))}
        </div>
        <footer>↑ ↓ 選擇　 ↵ 執行</footer>
      </div>
    </dialog>
  );
}
