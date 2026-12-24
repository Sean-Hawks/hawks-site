"use client";

import { useEffect, useRef, useState, useMemo, type CSSProperties, type PointerEvent } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Pause,
  Play,
  Download,
  X,
  Info,
  MoveHorizontal,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import Develop from "./Develop";
import { fmt, weekDay } from "../lib/journal";
import { printLayers } from "../lib/print";
import type { JournalDay } from "../types/journal";
import { usePrintDay } from "../components/DailyPrint";
import { Bloom, Register, pigments, accentFor } from "./Bloom";
import Drift from "./Drift";
import { PageTitle } from "./InkTitle";
import GlyphPlate from "./GlyphPlate";
import { Replay } from "./Terminal";
import { savePoster } from "./poster";
import s from "./edition.module.css";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Taipei",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function LocalTime() {
  const [time, setTime] = useState("--:--:--");
  useEffect(() => {
    const tick = () => setTime(clock.format(new Date()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className={s.clock}>
      <span /> TAIPEI, TW <time>{time}</time>
    </span>
  );
}

function Artwork({
  day,
  active,
  paused,
  ascii = false,
  zoom = false,
  scatter = false,
}: {
  day: JournalDay;
  active: number;
  paused: boolean;
  ascii?: boolean;
  zoom?: boolean;
  scatter?: boolean;
}) {
  const layers = useMemo(() => printLayers(day), [day]);
  const platen = useRef<HTMLDivElement>(null);
  const rotation = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  useEffect(() => {
    lens.current?.style.removeProperty("transform");
    platen.current?.style.removeProperty("transform");
  }, [zoom]);
  const drag = useRef<{ x: number; y: number; angle: number } | null>(null);
  const turn = useRef(0);
  const position = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    return { x, y, angle: (Math.atan2(y, x) * 180) / Math.PI };
  };
  return (
    <div
      className={s.artwork}
      data-zoom={zoom}
      role="img"
      aria-label={
        day.date +
        (day.catalog ? " 站內圖譜，" : " 生活圖譜，") +
        layers.map((l) => l.label + l.value).join("，")
      }
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = position(e);
      }}
      onPointerMove={(e) => {
        const { x, y, angle } = position(e);
        if (zoom) {
          const percent = (n: number) => Math.max(0, Math.min(100, 50 + n * 100));
          lens.current!.style.transform = "translate(" + -percent(x) / 2 + "%, " + -percent(y) / 2 + "%)";
        } else if (drag.current) {
          const delta = angle - drag.current.angle;
          turn.current += ((delta + 540) % 360) - 180;
          rotation.current!.style.transform = "rotate(" + turn.current + "deg)";
          drag.current = { x, y, angle };
        } else if (e.pointerType === "mouse") {
          // Keep pointer updates on the moving layer, not every SVG descendant.
          platen.current!.style.transform = "rotateX(" + -y * 15 + "deg) rotateY(" + x * 15 + "deg)";
        }
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onPointerLeave={() => platen.current?.style.removeProperty("transform")}
      onDoubleClick={() => {
        turn.current = 0;
        rotation.current?.style.removeProperty("transform");
      }}
    >
      <div ref={lens} className={s.lens}>
        <Register />
        <div ref={platen} className={s.platen}>
          <div ref={rotation} className={s.turn}>
            <div className={s.spin} data-paused={paused} data-ascii={ascii}>
              <Bloom layers={layers} active={active} date={day.date} />
              {(scatter || ascii) && <GlyphPlate active={active} />}
            </div>
          </div>
        </div>
        <span className={s.core}>{day.date.slice(-2)}</span>
      </div>
      {scatter && !paused && <Drift />}
    </div>
  );
}

function Legend({
  day,
  active,
  choose,
}: {
  day: JournalDay;
  active: number;
  choose: (index: number) => void;
}) {
  const layers = printLayers(day);
  return (
    <div className={s.legend} role="group" aria-label="圖譜分色">
      {layers.map((l, i) => (
        <button
          type="button"
          key={i}
          onClick={() => choose(active === i ? -1 : i)}
          aria-pressed={active === i}
          data-faint={active >= 0 && active !== i}
          title={l.label + " · " + (l.marks ? "每點 " : "每束線 ") + l.scale}
          style={{ "--dot": pigments[l.ink][1] } as CSSProperties}
        >
          <i />
          {l.label}
          <b>{l.value}</b>
        </button>
      ))}
    </div>
  );
}

function Lead() {
  return (
    <div className={s.lead}>
      <div className={s.byline}>
        <LocalTime />
        <Replay />
      </div>
      <h1>
        <PageTitle>Hawks</PageTitle>
      </h1>
      <p className={s.intro} lang="en">
        Coding helps me <em>survive</em>; <br />
        music makes me feel <em>alive</em>.
      </p>
      <div className={s.ctas}>
        <Link href="/timeline/" className={s.filled}>
          關於我 <ArrowUpRight size={17} />
        </Link>
        <a href="#journal" className={s.under}>
          最近寫的 <ArrowDown size={16} />
        </a>
      </div>
    </div>
  );
}

export default function Press({ days }: { days: JournalDay[] }) {
  const { day, select } = usePrintDay(days);
  const [active, setActive] = useState(-1);
  const [ascii, setAscii] = useState(false);
  const [paused, pause] = useState(false);
  const [error, setError] = useState(false);
  const [showDetails, setDetails] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [help, setHelp] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  function dismiss() {
    setDetails(false);
    setAscii(false);
    setHelp(false);
    setActive(-1);
  }
  useEffect(() => {
    if (!showDetails || open) return;
    const outside = (e: Event) => {
      const target = e.target as Node;
      // On touch, the browser may focus <main tabIndex="-1"> after tapping the artwork.
      if (e.type === "focusin" && target.contains(visual.current)) return;
      if (!visual.current?.contains(target)) dismiss();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    // A stationary pointer shouldn't keep the print covered as the page moves.
    const scroll = () => {
      if (!visual.current?.querySelector(":focus-visible")) dismiss();
    };
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [showDetails, open]);
  const [zoom, setZoom] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => pause(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.isComposing ||
        !stage.current ||
        stage.current.closest("[inert]") ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        (e.target as HTMLElement).closest(
          "input, textarea, [contenteditable],select,.header-navigation-panel",
        ) ||
        stage.current.getBoundingClientRect().bottom < 80
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setDetails(true);
        const controls = stage.current.querySelectorAll<HTMLButtonElement>(
          "." + s.deck + " ." + s.arrows + " button",
        );
        controls[e.key === "ArrowLeft" ? 0 : 1]?.click();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!day)
    return (
      <section className={s.press} aria-label="Hawks">
        <Lead />
        <div className={s.visual}>
          <div className={s.portrait}>
            <Image src="/avatar.jpg" width={720} height={720} priority alt="Hawks 的鯊魚玩偶" />
            <Develop />
          </div>
        </div>
      </section>
    );
  const label = day.catalog ? "站內圖譜" : "生活圖譜";
  const index = days.indexOf(day);
  const layers = printLayers(day);
  function change(date: string) {
    setActive(-1);
    setError(false);
    setHelp(false);
    select(date);
  }
  const move = (by: number) => change(days[(index + by + days.length) % days.length].date);
  const arrows = days.length > 1 && (
    <div className={s.arrows}>
      <button aria-label="前一張圖譜" onClick={() => move(-1)} disabled={days.length < 2}>
        <ArrowLeft />
      </button>
      <button aria-label="後一張圖譜" onClick={() => move(1)} disabled={days.length < 2}>
        <ArrowRight />
      </button>
    </div>
  );
  const motion = (
    <button
      className={s.circle}
      title={paused ? "播放" : "暫停"}
      aria-label={paused ? "播放圖譜" : "暫停圖譜"}
      onClick={() => pause(!paused)}
    >
      {paused ? <Play /> : <Pause />}
    </button>
  );
  const legend = <Legend active={active} day={day} choose={setActive} />;
  const download = async () => {
    const view = dialog.current?.open ? dialog.current : stage.current;
    const svg = view?.querySelector<SVGSVGElement>("." + s.bloom);
    const marks = view?.querySelector("." + s.register + " g");
    if (!svg || !marks || saving) return;
    setSaving(true);
    setError(false);
    try {
      await savePoster(svg, marks, day.date, layers, ascii, !!day.catalog);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  const artwork = (
    <Artwork
      scatter
      key={JSON.stringify(day)}
      ascii={!showDetails || ascii}
      day={day}
      active={active}
      paused={paused}
    />
  );
  const selection = layers[active];
  const caption = selection
    ? selection.label +
      " · " +
      selection.value +
      "　/　" +
      (selection.marks ? "每點 " : "每束線 ") +
      selection.scale
    : "";
  return (
    <section
      id="daily-print"
      ref={stage}
      className={s.press}
      aria-label={label}
      onKeyDown={(e) => {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          if (!open) setDetails(true);
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
        if (e.key === "Escape") {
          setHelp(false);
          setActive(-1);
        }
      }}
    >
      <Lead />
      <div
        className={s.visual}
        ref={visual}
        data-details={showDetails}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || showDetails) return;
          const art = (e.target as Element).closest("." + s.artwork);
          if (!art) return;
          const { left, top, width, height } = art.getBoundingClientRect();
          if (Math.hypot((e.clientX - left) / width - 0.5, (e.clientY - top) / height - 0.5) < 0.47)
            setDetails(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && !open && !visual.current?.querySelector(":focus-visible"))
            dismiss();
        }}
        onPointerDown={(e) => {
          touchStart.current =
            e.pointerType !== "mouse" && (e.target as Element).closest("." + s.artwork)
              ? { x: e.clientX, y: e.clientY }
              : null;
        }}
        onPointerUp={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) {
            if (showDetails) dismiss();
            else setDetails(true);
          }
        }}
        onPointerCancel={() => {
          touchStart.current = null;
        }}
      >
        {artwork}
        <button
          type="button"
          className={s.discover}
          aria-label={(showDetails ? "隱藏" : "顯示") + label}
          aria-expanded={showDetails}
          aria-controls="print-details"
          onClick={() => (showDetails ? dismiss() : setDetails(true))}
        >
          <Info size={18} />
        </button>
        <div className={s.tools} inert={!showDetails}>
          <button
            type="button"
            className={s.about}
            aria-label={label + "說明"}
            onClick={() => setHelp(!help)}
            aria-expanded={help}
          >
            {label} <Info size={14} />
          </button>
          <div className={s.functions}>
            <button
              type="button"
              className={s.mode}
              aria-label={ascii ? "切換為細線圖" : "切換為 ASCII"}
              onClick={() => setAscii(!ascii)}
            >
              {ascii ? "細線" : "ASCII"}
            </button>
            {motion}
            <button
              className={s.circle}
              aria-label="放大圖譜"
              title="放大圖譜"
              onClick={() => {
                setOpen(true);
                dialog.current?.showModal();
              }}
            >
              <Maximize2 />
            </button>
          </div>
          {help && (
            <div className={s.help}>
              <button aria-label="關閉說明" onClick={() => setHelp(false)}>
                <X size={17} />
              </button>
              {day.catalog ? (
                <>
                  <b>Hawks.tw 的收藏與創作</b>
                  <p>每一層代表一種公開內容，數量決定線條密度。點圖例可以單看一層。</p>
                </>
              ) : (
                <>
                  <b>一天，一張版畫。</b>
                  <p>步數和時長決定線條的密度，沒計時的紀錄用圓點顯示。點圖例可以單看一層。</p>
                </>
              )}
              <p>拖曳旋轉，雙擊回正。放大後可以儲存海報。</p>
            </div>
          )}
        </div>
        <div className={s.deck} id="print-details" inert={!showDetails}>
          <div className={s.heading}>
            <div className={s.date}>
              <time dateTime={day.date}>
                {day.date.replaceAll("-", ".")}　週{weekDay(day.date)}
              </time>
              {arrows}
            </div>
            {days.length > 1 && (
              <div className={s.days} role="group" aria-label="切換日期">
                {days.map((d) => (
                  <button
                    key={d.date}
                    onClick={() => change(d.date)}
                    title={fmt(d.date) + " 週" + weekDay(d.date)}
                    aria-label={fmt(d.date) + " 週" + weekDay(d.date)}
                    aria-pressed={d === day}
                  >
                    <Bloom layers={printLayers(d)} date={d.date} mini />
                  </button>
                ))}
              </div>
            )}
            <Link href={day.catalog ? "/now/" : "/now/?day=" + day.date}>
              {day.catalog ? "最近的我" : "當日手帳"} <ArrowUpRight size={14} />
            </Link>
          </div>
          {legend}
          {selection && (
            <button className={s.tip} onClick={() => setActive(-1)}>
              {caption} <X size={14} />
            </button>
          )}
        </div>
      </div>
      <dialog
        className={s.dialog}
        ref={dialog}
        onClose={() => {
          setOpen(false);
          setZoom(false);
          if (!visual.current?.matches(":hover, :focus-within")) dismiss();
        }}
        aria-label={label + "放大檢視"}
      >
        {open && (
          <div>
            <header>
              <b>
                Hawks.tw <em>/</em> {day.catalog ? "Site Print" : "Daily Print"}
              </b>
              <button
                className={s.circle}
                onClick={() => dialog.current?.close()}
                aria-label="關閉放大檢視"
              >
                <X />
              </button>
            </header>
            <div className={s.enlarged}>
              <Artwork
                key={JSON.stringify(day)}
                ascii={ascii}
                day={day}
                active={active}
                paused={paused || zoom}
                zoom={zoom}
              />
              <button
                className={s.circle}
                aria-label={zoom ? "縮回全圖" : "放大兩倍"}
                onClick={() => setZoom(!zoom)}
              >
                {zoom ? <ZoomOut /> : <ZoomIn />}
              </button>
            </div>
            <div className={s.instructions}>
              {zoom ? (
                "移動游標或滑動查看細節"
              ) : selection ? (
                caption
              ) : (
                <>
                  <MoveHorizontal size={16} />
                  拖曳旋轉 <RotateCcw size={14} />
                  雙擊回正
                </>
              )}
            </div>
            {legend}
            <footer>
              <time>{day.date.replaceAll("-", ".")}</time>
              {arrows}
              {!zoom && motion}
              <button className={s.filled} disabled={saving} onClick={download}>
                <Download size={16} />
                {saving ? "製作中" : "儲存海報"}
              </button>
              {error && <div role="alert">無法儲存，請重試。</div>}
            </footer>
          </div>
        )}
      </dialog>
    </section>
  );
}

export { accentFor };
