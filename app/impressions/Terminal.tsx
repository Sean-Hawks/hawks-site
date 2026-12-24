"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { JournalDay } from "../types/journal";
import { printLayers } from "../lib/print";
import { printSurface } from "./print-surface";
import { openingScene, samplePlate } from "./terminal-print";
import s from "./terminal.module.css";
import page from "./edition.module.css";

const seen = "hawks:scroll-opening:v2";
export const replayEvent = "hawks:replay-opening";
// Keep deep links and reduced-motion visits at their normal document positions.
const prepare = `(() => {
  const params=new URLSearchParams(location.search);
  if(location.hash || params.get("edition")==="classic" || params.has("view") ||
    document.documentElement.dataset.gui==="console" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if(params.get("intro")!=="1" && (params.has("print") || sessionStorage.getItem("${seen}")))return;
  } catch {}
  document.documentElement.dataset.opening="pending";
  setTimeout(()=>{delete document.documentElement.dataset.opening},5000);
})()`;

export function Replay() {
  return (
    <button
      type="button"
      title="重播開場"
      aria-label="重播開場"
      className={s.replay}
      onClick={() => window.dispatchEvent(new Event(replayEvent))}
    >
      <b>&gt;_</b> 開場
    </button>
  );
}

function ease(v: number) {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
}

export default function Terminal({
  day,
  contents,
}: {
  day?: JournalDay;
  contents: { label: string; value: number }[];
}) {
  const track = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const [paused, setPaused] = useState(false);
  const current = useRef(day);
  const redraw = useRef<(() => void) | null>(null);
  const stopped = useRef(false);
  const automatic = useRef<boolean | null>(null);
  const rows = day ? printLayers(day, "en") : contents;
  useLayoutEffect(() => {
    current.current = day;
    redraw.current?.();
  }, [day]);

  useLayoutEffect(() => {
    const rail = track.current!,
      win = screen.current!,
      surface = canvas.current!;
    const home = rail.parentElement!.querySelector<HTMLElement>("." + page.station)!;
    const hero = () => home.querySelector<HTMLElement>("." + page.artwork + ", ." + page.portrait)!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    automatic.current ??= root.dataset.opening === "pending";
    let distance = 0,
      active = false,
      frame = 0,
      clock = 0,
      prev = 0,
      lastDraw = 0,
      progress = -1,
      version = 0;
    let painter: ReturnType<typeof printSurface> | undefined;
    let target: DOMRect, plate: Uint8ClampedArray | undefined;
    let width = 0,
      height = 0,
      ratio = 0;
    let sceneDay: JournalDay | undefined;
    const pointer = { x: -1, y: -1 },
      mouse = { x: -1, y: -1 };

    let complete = false;
    function paint(moved: boolean) {
      if (!painter) return;
      const t = progress;
      const zoom = ease((t - 0.035) / 0.63);
      // Once fully zoomed, only the circular reveal changes.
      if (zoom < 1 || !complete) {
        painter.draw({ kind: "opening", time: clock, pointer, exit: zoom, target, pixels: plate });
        complete = zoom === 1;
      }
      if (!moved) return;
      win.dataset.revealing = String(t > 0.74);
      win.dataset.mask = String(t > 0.59);
      const radius = Math.hypot(
        Math.max(target.x + target.width / 2, innerWidth - target.x - target.width / 2),
        Math.max(target.y + target.height / 2, innerHeight - target.y - target.height / 2),
      );
      const reveal = Math.max(0, (t - 0.59) / 0.41);
      win.style.setProperty("--radius", reveal * (0.38 + 0.62 * reveal) * (radius + 55) - 26 + "px");
      win.style.setProperty("--hello", String(1 - ease((t - 0.055) / 0.17)));
      win.style.setProperty("--chrome", String(1 - ease((t - 0.56) / 0.19)));
      win.style.setProperty("--log", String(ease((t - 0.22) / 0.15) * (1 - ease((t - 0.63) / 0.13))));
      win.style.setProperty("--read", String(ease((t - 0.24) / 0.34)));
      meter.current!.style.transform = "scaleX(" + t + ")";
    }
    function tick(now: number) {
      if (!active) return;
      if (!stopped.current) {
        clock += Math.min(64, Math.max(0, now - prev)) / 1000;
        pointer.x += (mouse.x - pointer.x) * 0.15;
        pointer.y += (mouse.y - pointer.y) * 0.15;
      }
      prev = now;
      const t = Math.min(1, Math.max(0, window.scrollY / distance));
      if (t !== progress || (!stopped.current && t < 0.67 && now - lastDraw >= 30)) {
        const moved = t !== progress;
        progress = t;
        lastDraw = now;
        paint(moved);
      }
      frame = active && !stopped.current && t < 0.67 ? requestAnimationFrame(tick) : 0;
    }
    function request() {
      if (active && !frame) frame = requestAnimationFrame(tick);
    }
    function release() {
      active = false;
      version++;
      cancelAnimationFrame(frame);
      frame = 0;
      const focused = win.contains(document.activeElement);
      win.hidden = true;
      home.inert = false;
      if (focused) home.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
      painter?.dispose();
      painter = undefined;
      plate = undefined;
    }
    function measure() {
      target = hero().getBoundingClientRect();
      const selected = current.current;
      const w = win.clientWidth,
        h = win.clientHeight;
      if (!painter || width !== w || height !== h || ratio !== devicePixelRatio || sceneDay !== selected) {
        painter?.dispose();
        if (sceneDay !== selected) plate = undefined;
        width = w;
        height = h;
        ratio = devicePixelRatio;
        sceneDay = selected;
        painter = printSurface(
          surface,
          openingScene(
            w,
            h,
            selected ? printLayers(selected) : [],
            selected ? Number(selected.date.slice(-2)) : 0,
          ),
        );
      }
      complete = false;
      win.style.setProperty("--x", target.x + target.width / 2 + "px");
      win.style.setProperty("--y", target.y + target.height / 2 + "px");
      progress = -1;
    }
    function show() {
      active = true;
      win.hidden = false;
      if (home.contains(document.activeElement)) win.focus({ preventScroll: true });
      home.inert = true;
      try {
        measure();
      } catch {
        release();
        rail.hidden = true;
        distance = 0;
        return;
      }
      const artwork = hero().querySelector<SVGSVGElement | HTMLImageElement>("." + page.bloom + ", img");
      const id = ++version;
      if (artwork)
        samplePlate(artwork)
          .then((data) => {
            if (id !== version) return;
            plate = data;
            complete = false;
            progress = -1;
            request();
          })
          .catch(() => {
            /* Retain the procedural flower until the paper is visible. */
          });
      prev = performance.now();
      tick(prev);
    }
    // Stop a fling at the hero. A pause, a new swipe, or sustained wheel
    // input can rewind it. A long stream of wheel events must not lock it.
    let below = false;
    let landed = -Infinity;
    // Browser-generated scroll events must never reset the wheel gesture gap.
    let lastWheel = -Infinity;
    let lastPush = -Infinity;
    let previousDelta = 0;
    function beginGesture() {
      landed = -Infinity;
    }
    function wheel(e: WheelEvent) {
      if (!distance || e.ctrlKey || e.deltaY >= 0) return;
      const now = performance.now();
      const delta = -e.deltaY * (e.deltaMode === 0 ? 1 : 16);
      const pushing = delta >= 4 && delta >= previousDelta;
      if (now - lastWheel > 180 || (now - landed > 200 && pushing)) beginGesture();
      previousDelta = delta;
      lastWheel = now;
    }
    function sync() {
      const y = window.scrollY;
      if (distance && y > distance + 0.5) {
        below = true;
      } else if (below) {
        below = false;
        landed = lastPush = performance.now();
      }
      if (distance && y < distance - 0.5) {
        const now = performance.now();
        if (now - landed < 1200 && now - lastPush < 200) {
          lastPush = now;
          scrollTo(distance, true);
          return;
        }
        beginGesture();
        if (!active) show();
        else request();
      } else if (active) release();
    }
    let resizeTimer = 0;
    function size() {
      const last = distance;
      distance = rail.offsetHeight;
      if (last && distance && last !== distance) {
        const y = window.scrollY;
        scrollTo(y >= last ? distance + y - last : (y / last) * distance, true);
      }
      // Keep the previous canvas stretched during continuous viewport changes,
      // including the collapsing browser toolbar on phones.
      clearTimeout(resizeTimer);
      if (active) {
        resizeTimer = window.setTimeout(() => {
          if (!active) return;
          measure();
          request();
        }, 120);
      }
      sync();
    }
    let alignFrame = 0;
    function mount() {
      rail.hidden = false;
      // Deep links skip autoplay but still need space above the hero to rewind.
      if (!automatic.current) {
        const anchor = document.getElementById(location.hash.slice(1));
        const align = () => {
          if (reduced.matches || rail.hidden) return;
          if (window.scrollY < rail.offsetHeight) scrollTo(rail.offsetHeight, true);
          if (anchor && anchor !== home) anchor.scrollIntoView({ behavior: "instant" });
          size();
        };
        align();
        // Next can reset scroll after layout effects on a client navigation.
        alignFrame = requestAnimationFrame(align);
      } else size();
      try {
        sessionStorage.setItem(seen, "1");
      } catch {}
    }
    function scrollTo(y: number, immediate = false) {
      window.scrollTo({ top: y, behavior: immediate || reduced.matches ? "instant" : "smooth" });
    }
    function replay() {
      if (reduced.matches) return;
      if (rail.hidden) {
        rail.hidden = false;
        distance = rail.offsetHeight;
        scrollTo(distance, true);
      }
      if (window.scrollY > distance) scrollTo(distance, true);
      below = false;
      beginGesture();
      scrollTo(0);
      sync();
    }
    function skip() {
      scrollTo(distance, true);
      sync();
    }
    function advance() {
      scrollTo(Math.min(window.scrollY + distance * 0.25, distance));
    }
    function pause() {
      stopped.current = !stopped.current;
      setPaused(stopped.current);
      prev = performance.now();
      request();
    }
    function key(e: KeyboardEvent) {
      if (!e.repeat && (["ArrowUp", "PageUp", "Home"].includes(e.key) || (e.shiftKey && e.key === " "))) {
        beginGesture();
      }
      if (!active || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        skip();
      } else if (e.key === "Enter" && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        advance();
      }
    }
    function point(e: PointerEvent) {
      mouse.x = e.clientX / innerWidth;
      mouse.y = e.clientY / innerHeight;
    }
    function leave() {
      mouse.x = mouse.y = -1;
    }
    function motion() {
      if (!reduced.matches) {
        automatic.current = false;
        mount();
        return;
      }
      const y = window.scrollY - distance;
      release();
      rail.hidden = true;
      distance = 0;
      scrollTo(Math.max(0, y), true);
    }
    const skipButton = win.querySelector("." + s.skip)!;
    const down = win.querySelector("." + s.down)!;
    redraw.current = () => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = 0;
      plate = undefined;
      show();
    };
    const pauseButton = win.querySelector("." + s.pause)!;
    if (!reduced.matches) mount();
    delete root.dataset.opening;
    window.addEventListener("resize", size);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("pointerdown", beginGesture, { passive: true });
    window.addEventListener(replayEvent, replay);
    window.addEventListener("keydown", key);
    win.addEventListener("pointermove", point);
    win.addEventListener("pointerleave", leave);
    skipButton.addEventListener("click", skip);
    down.addEventListener("click", advance);
    pauseButton.addEventListener("click", pause);
    surface.addEventListener("click", advance);
    reduced.addEventListener("change", motion);
    return () => {
      clearTimeout(resizeTimer);
      cancelAnimationFrame(alignFrame);
      redraw.current = null;
      window.removeEventListener("resize", size);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", beginGesture);
      window.removeEventListener(replayEvent, replay);
      window.removeEventListener("keydown", key);
      win.removeEventListener("pointermove", point);
      win.removeEventListener("pointerleave", leave);
      skipButton.removeEventListener("click", skip);
      down.removeEventListener("click", advance);
      pauseButton.removeEventListener("click", pause);
      surface.removeEventListener("click", advance);
      reduced.removeEventListener("change", motion);
      release();
    };
  }, []);

  return (
    <>
      <div className={s.track} hidden ref={track} aria-hidden="true" />
      <script dangerouslySetInnerHTML={{ __html: prepare }} />
      <section ref={screen} className={s.screen} hidden aria-label="Hawks 開場" tabIndex={-1}>
        <div ref={canvas} aria-hidden="true" />
        <div className={s.overlay} data-stopped={paused}>
          <header>
            <strong>hawks.tw</strong>
            <button type="button" className={s.skip}>
              跳過 <kbd>esc</kbd>
            </button>
          </header>
          <div className={s.greeting}>
            嗨早安！這裡是 Hawks.tw！
            <i />
          </div>
          <div className={s.log} lang="en" aria-hidden="true">
            <div>
              {day ? (
                <>
                  {day.catalog ? "~/hawks.tw" : "~/daily-print"} <span> / </span> {day.date}
                </>
              ) : (
                "~/hawks.tw"
              )}
            </div>
            <ul>
              {rows.slice(0, 6).map((l, i) => (
                <li key={i}>
                  <small>{String(i + 1).padStart(2, "0")}</small>
                  {l.label}
                  <i />
                  {l.value}
                </li>
              ))}
            </ul>
          </div>
          <footer>
            <div className={s.info}>
              {day ? (
                <>
                  <time>{day.date.replaceAll("-", ".")}</time>
                  <span>/</span>
                  {String(rows.length).padStart(2, "0")} LAYERS
                </>
              ) : (
                "HAWKS.TW / INDEX"
              )}
            </div>
            <div className={s.meter}>
              <span ref={meter} />
            </div>
            <div className={s.controls}>
              <button type="button" className={s.pause} aria-label={paused ? "播放開場" : "暫停開場"}>
                {paused ? "▶" : "Ⅱ"}
              </button>
              <button type="button" className={s.down}>
                向下捲動 <span>↓</span>
              </button>
            </div>
          </footer>
        </div>
      </section>
    </>
  );
}
