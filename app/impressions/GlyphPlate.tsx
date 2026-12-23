import { useEffect, useRef } from "react";
import { samplePlate } from "./terminal-print";
import s from "./edition.module.css";

export function drawGlyphs(canvas: HTMLCanvasElement, pixels: Uint8ClampedArray) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 22px JetBrains, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const scale = ".:+ox*%#@";
  // The display is a fixed grid, one glyph for two vertical samples.
  for (let y = 0; y < 144; y += 2) {
    for (let x = 0; x < 144; x++) {
      const pos = 4 * (x + y * 144),
        below = pos + 4 * 144;
      const i = pixels[pos + 3] > pixels[below + 3] ? pos : below;
      const a = pixels[i + 3] / 255;
      if (!a) continue;
      ctx.fillStyle =
        "rgba(" + pixels[i] + "," + pixels[i + 1] + "," + pixels[i + 2] + "," + Math.sqrt(a) + ")";
      ctx.fillText(
        scale[
          Math.min(scale.length - 1, Math.floor(a * (scale.length - 0.7) + ((x * 19 + y * 7) % 17) / 17))
        ],
        x * 12 + 6,
        y * 12 + 12,
      );
    }
  }
}

export default function GlyphPlate({ active }: { active: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const svg = canvas.previousElementSibling as SVGSVGElement;
    let current = true;
    samplePlate(svg)
      .then((pixels) => {
        if (!current) return;
        drawGlyphs(canvas, pixels);
        canvas.dataset.ready = "true";
      })
      .catch(() => {
        canvas.dataset.ready = "false";
      });
    return () => {
      current = false;
    };
  }, [active]);
  return <canvas ref={ref} aria-hidden="true" className={s.glyphs} width={1728} height={1728} />;
}
