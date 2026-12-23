"use client";

import { useContext, useEffect, useRef } from "react";
import { bindReveal, PlainReading } from "./reveal";
import s from "./ink-title.module.css";

// Sample the same typeface and baseline as the selectable heading below it.
function typeset(word: HTMLSpanElement, canvas: HTMLCanvasElement, text: string) {
  const css = getComputedStyle(word);
  const size = parseFloat(css.fontSize);
  const multiline = word.hasAttribute("data-multiline");
  const cell = multiline ? Math.max(0.95, size / 32) : Math.max(1.55, size / 48);
  const width = word.offsetWidth,
    height = word.offsetHeight;
  if (!width || !height) return;
  const sheet = document.createElement("canvas");
  const pen = sheet.getContext("2d");
  const out = canvas.getContext("2d");
  if (!pen || !out) return;
  sheet.width = Math.ceil(width / cell);
  sheet.height = Math.ceil(height / (cell * 1.55));
  pen.scale(1 / cell, 1 / (cell * 1.55));
  pen.font = css.fontStyle + " " + css.fontWeight + " " + css.fontSize + " " + css.fontFamily;
  pen.letterSpacing = css.letterSpacing;
  const baseline = word.querySelector("i")!.offsetTop;
  if (multiline) {
    // Use the browser's line breaks for mixed CJK and Latin article titles.
    const node = word.querySelector("span")!.firstChild!;
    const range = document.createRange();
    const lines: { top: number; left: number; text: string }[] = [];
    let start = 0;
    for (const character of text) {
      range.setStart(node, start);
      start += character.length;
      range.setEnd(node, start);
      const rect = range.getBoundingClientRect();
      const current = lines.at(-1);
      if (!current || Math.abs(current.top - rect.top) > size * 0.6)
        lines.push({ top: rect.top, left: rect.left, text: character });
      else current.text += character;
    }
    const left = word.getBoundingClientRect().left;
    lines.forEach((line, i) =>
      pen.fillText(
        line.text,
        line.left - left,
        baseline - (lines.length - 1 - i) * parseFloat(css.lineHeight),
      ),
    );
  } else pen.fillText(text, word.clientLeft + parseFloat(css.paddingLeft), baseline);
  const pixels = pen.getImageData(0, 0, sheet.width, sheet.height).data;
  const ratio = Math.min(3, Math.max(2, devicePixelRatio));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  out.scale(ratio, ratio);
  out.fillStyle = getComputedStyle(canvas).color;
  out.font = "bold " + cell * 1.87 + "px JetBrains, monospace";
  out.textAlign = "center";
  out.textBaseline = "middle";
  const ramp = ":/=+*%#@";
  for (let y = 0; y < sheet.height; y++)
    for (let x = 0; x < sheet.width; x++) {
      const a = pixels[4 * (y * sheet.width + x) + 3] / 255;
      if (a < 0.08) continue;
      const grain = ((x * 23 + y * 11 + x * y * 3) % 17) / 17;
      out.globalAlpha = Math.min(1, a * 1.65);
      out.fillText(
        ramp[Math.floor((a * 0.63 + grain * 0.36) * ramp.length)],
        (x + 0.5) * cell,
        (y + 0.5) * cell * 1.55,
      );
    }
  word.dataset.ink = "true";
}

function Floret() {
  return (
    <svg aria-hidden="true" viewBox="-50 -50 100 100" fill="currentColor">
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} transform={"rotate(" + i * 30 + ")"} d="M-4.5 0L-7 -48H7L4.5 0Z" />
      ))}
    </svg>
  );
}

export function PageTitle({ children }: { children: string }) {
  return (
    <span className={s.pageTitle}>
      <InkTitle>{children}</InkTitle>
      <sup className={s.floret} aria-hidden="true">
        <Floret />
      </sup>
    </span>
  );
}

type TitleProps = { children: string; multiline?: boolean };

export default function InkTitle(props: TitleProps) {
  return useContext(PlainReading) ? props.children : <PrintedTitle {...props} />;
}

function PrintedTitle({ children, multiline = false }: TitleProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const word = ref.current!;
    if (!word.closest("[data-display]")) return;
    const canvas = word.querySelector("canvas")!;
    const unbind = bindReveal(word);
    let disposed = false;
    const redraw = () => {
      if (!disposed) typeset(word, canvas, children);
    };
    const resize = new ResizeObserver(redraw);
    resize.observe(word);
    const palette = new MutationObserver(redraw);
    const edition = word.closest("[data-display]");
    if (edition) palette.observe(edition, { attributes: true, attributeFilter: ["data-display", "style"] });
    document.fonts.ready.then(redraw);
    return () => {
      disposed = true;
      resize.disconnect();
      palette.disconnect();
      unbind();
    };
  }, [children, multiline]);
  return (
    <span className={s.word} data-multiline={multiline || undefined} ref={ref}>
      <canvas aria-hidden="true" />
      <span>
        {children}
        <i aria-hidden="true" />
      </span>
    </span>
  );
}
