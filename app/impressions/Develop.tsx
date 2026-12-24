"use client";

import { useContext, useEffect, useRef } from "react";
import { bindReveal, PlainReading } from "./reveal";

// Match the adjacent image's object-fit so the type lines up as the print develops.
function raster(image: HTMLImageElement, canvas: HTMLCanvasElement) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height || !image.naturalWidth) return false;
  const cell = Math.max(2.4, Math.min(4.5, width / 60), width / 103);
  const cols = Math.ceil(width / cell),
    rows = Math.ceil(height / (1.58 * cell));
  const sample = document.createElement("canvas");
  sample.width = cols;
  sample.height = rows;
  const ctx = sample.getContext("2d")!;
  const css = getComputedStyle(image);
  const fit = css.objectFit === "contain" ? Math.min : Math.max;
  const scale = fit(width / image.naturalWidth, height / image.naturalHeight);
  const w = ((image.naturalWidth * scale) / width) * cols,
    h = ((image.naturalHeight * scale) / height) * rows;
  ctx.fillStyle = "#faf8f3";
  ctx.fillRect(0, 0, cols, rows);
  const [x, y] = css.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
  ctx.drawImage(image, (cols - w) * x, (rows - h) * y, w, h);
  const pixels = ctx.getImageData(0, 0, cols, rows).data;
  const dpr = Math.min(2, 1800 / Math.max(width, height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const pen = canvas.getContext("2d")!;
  pen.scale(dpr, dpr);
  pen.fillStyle = "#090b11";
  pen.fillRect(0, 0, width, height);
  // A dim grid of the sampled colours keeps shadows legible between the glyphs.
  pen.imageSmoothingEnabled = false;
  pen.globalAlpha = 0.26;
  pen.drawImage(sample, 0, 0, width, height);
  pen.globalAlpha = 1;
  pen.font = "bold " + cell * 1.68 + "px monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const chars = " .:-/+=*ox%#@";
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = 4 * (y * cols + x);
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      const luma = (0.27 * r + 0.58 * g + 0.15 * b) / 255;
      pen.fillStyle = "rgb(" + (r + 24) + "," + (g + 28) + "," + (b + 49) + ")";
      pen.fillText(
        chars[Math.round(Math.sqrt(luma) * (chars.length - 1))],
        ((x + 0.5) * width) / cols,
        ((y + 0.5) * height) / rows,
      );
    }
  return true;
}

export default function Develop({ retain = false }: { retain?: boolean }) {
  return useContext(PlainReading) ? null : <PrintImage retain={retain} />;
}

function PrintImage({ retain }: { retain: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    if (!canvas.closest("[data-display]")) return;
    const image = canvas.previousElementSibling as HTMLImageElement;
    const frame = canvas.parentElement!;
    const unbind = bindReveal(frame);
    let rendered = "";
    function draw() {
      if (!image.complete) return;
      // Image load and the initial ResizeObserver notification often coincide.
      const key = [image.currentSrc, canvas.clientWidth, canvas.clientHeight, devicePixelRatio].join(":");
      if (key === rendered) return;
      try {
        if (raster(image, canvas)) {
          frame.dataset.ink = "true";
          rendered = key;
        }
      } catch {
        // Images without canvas access keep the original link and image.
        delete frame.dataset.ink;
      }
    }
    const resize = new ResizeObserver(draw);
    // A small carousel can reuse the same canvases on scroll and when flipping back.
    // Long galleries still release their backing stores below.
    if (retain) {
      resize.observe(canvas);
      image.addEventListener("load", draw);
      return () => {
        resize.disconnect();
        image.removeEventListener("load", draw);
        unbind();
      };
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          resize.observe(canvas);
          image.addEventListener("load", draw);
        } else {
          resize.disconnect();
          // Release the backing store on long galleries.
          rendered = "";
          delete frame.dataset.ink;
          canvas.width = canvas.height = 0;
          image.removeEventListener("load", draw);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(canvas);
    return () => {
      unbind();
      observer.disconnect();
      resize.disconnect();
      image.removeEventListener("load", draw);
    };
  }, [retain]);
  return <canvas aria-hidden="true" data-print-image="" ref={ref} />;
}
