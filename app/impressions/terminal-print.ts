import type { Etching } from "../lib/print";

const ramp = " .:·-+~=/*ox%#@█";
const cool = [
  "#060709",
  "#101527",
  "#1b2442",
  "#273768",
  "#365098",
  "#4767cf",
  "#5274ed",
  "#6086ff",
  "#7799ff",
  "#95acff",
  "#abc2ff",
  "#bed3ff",
  "#d0dfff",
  "#e3ecff",
  "#fcfaff",
  "#fff",
];
const warm = [
  "#060709",
  "#221319",
  "#3d1c20",
  "#65232a",
  "#923227",
  "#be412d",
  "#f24b2b",
  "#ff633e",
  "#ff8159",
  "#ff9d77",
  "#ffb78e",
  "#ffd5b7",
  "#ffe6d0",
  "#ffece1",
  "#fff6ee",
  "#fff",
];
const palettes = [cool, warm];
export type Point = { x: number; y: number };

// Cache the whole type ramp once, including high-DPI text rasterization.
function atlas(w: number, h: number) {
  const sheet = document.createElement("canvas");
  sheet.width = w * ramp.length;
  sheet.height = 2 * h;
  const pen = sheet.getContext("2d")!;
  pen.font = "bold " + Math.round(w * 1.55) + "px monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  palettes.forEach((palette, k) =>
    palette.forEach((color, i) => {
      pen.fillStyle = color;
      pen.fillText(ramp[i], (i + 0.5) * w, (k + 0.54) * h);
    }),
  );
  return sheet;
}

// Match the artwork shown at the end of the zoom. Without a journal, use the site's portrait.
const samples = new WeakMap<SVGSVGElement, { key: string; result: Promise<Uint8ClampedArray> }>();
export function samplePlate(source: SVGSVGElement | HTMLImageElement) {
  if (source instanceof HTMLImageElement) return rasterize(source);
  // A new date mounts a new SVG. Within a date, only the highlighted layer changes.
  const key = Array.from(source.querySelectorAll("g[opacity]"), (g) => g.getAttribute("opacity")).join(",");
  const cached = samples.get(source);
  if (cached?.key === key) return cached.result;
  const result = rasterize(source);
  samples.set(source, { key, result });
  result.catch(() => {
    if (samples.get(source)?.result === result) samples.delete(source);
  });
  return result;
}

async function rasterize(source: SVGSVGElement | HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 144;
  const ctx = canvas.getContext("2d")!;
  if (source instanceof HTMLImageElement) {
    await source.decode();
    const { naturalWidth: w, naturalHeight: h } = source;
    const size = Math.min(w, h);
    ctx.beginPath();
    ctx.arc(72, 72, 72, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(source, (w - size) / 2, (h - size) / 2, size, size, 0, 0, 144, 144);
    const pixels = ctx.getImageData(0, 0, 144, 144).data;
    // The glyph field uses alpha for intensity.
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i + 3] *= (pixels[i] * 0.27 + pixels[i + 1] * 0.58 + pixels[i + 2] * 0.15) / 255;
    }
    return pixels;
  }
  const svg = source.cloneNode(true) as SVGSVGElement;
  svg.setAttribute("width", "144");
  svg.setAttribute("height", "144");
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }),
  );
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, 144, 144).data;
}

export function openingScene(width: number, height: number, layers: Etching[], day: number) {
  const ratio = Math.min(2, devicePixelRatio);
  const w = Math.round(Math.max(6.5, width / 126, Math.sqrt((width * height) / 18000)) * ratio);
  const h = Math.round(w * 1.53);
  return {
    kind: "opening" as const,
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
    ratio,
    w,
    h,
    layers,
    day,
    sheet: atlas(w, h),
  };
}
