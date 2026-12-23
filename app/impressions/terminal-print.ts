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
const clamp = (v: number) => Math.max(0, Math.min(1, v));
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
export async function samplePlate(source: SVGSVGElement | HTMLImageElement) {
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

export function field(canvas: HTMLCanvasElement, layers: Etching[], day: number) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const ratio = Math.min(2, window.devicePixelRatio);
  const width = (canvas.width = Math.round(canvas.clientWidth * ratio));
  const height = (canvas.height = Math.round(canvas.clientHeight * ratio));
  const w = Math.round(
    Math.max(6.5, canvas.clientWidth / 126, Math.sqrt((canvas.clientWidth * canvas.clientHeight) / 18000)) *
      ratio,
  );
  const h = Math.round(w * 1.53);
  const sheet = atlas(w, h);
  const ink = layers.find((l) => l.turns) ?? layers[0];
  const petals = ink?.petals ?? 7;
  const seed = day * 0.37;
  const hot = ["red", "ochre", "gold"].includes(ink?.ink);
  const folds = 10 + Math.round((ink?.turns ?? 0) * 0.2);
  const base = Math.min(Math.max(width, height) * 0.53, Math.min(width, height) * 0.9);
  const { sin, cos, atan2, sqrt } = Math;

  return function draw(
    time: number,
    pointer: Point,
    exit: number,
    target: DOMRect,
    plate?: Uint8ClampedArray,
  ) {
    ctx.fillStyle = "#070809";
    ctx.fillRect(0, 0, width, height);
    const cx = width / 2 + exit * ((target.x + target.width / 2) * ratio - width / 2);
    const cy = height / 2 + exit * ((target.y + target.height / 2) * ratio - height / 2);
    const zoom = base + ((target.width * ratio) / 2 - base) * exit;
    const mix = clamp((exit - 0.26) / 0.67);
    const entry = clamp(time / 0.83);
    const px = pointer.x * width,
      py = pointer.y * height;
    const phase = seed + time * 0.125 + exit * 1.2;
    const breath = 1 + 0.045 * sin(time * 1.15);
    for (let y = 0; y < height; y += h) {
      for (let x = 0; x < width; x += w) {
        const u = (x + w * 0.5 - cx) / zoom,
          v = (y + h * 0.5 - cy) / zoom;
        let brightness = 0;
        let color = hot ? 1 : 0;
        if (mix < 1) {
          const dx = (x - px) / base,
            dy = (y - py) / base;
          const d = dx * dx + dy * dy;
          const pull = 0.48 / (1 + d * 26);
          const a = u + dx * pull,
            b = v + dy * pull;
          const r = sqrt(a * a + b * b) * breath;
          const angle = atan2(b, a);
          // A lobed envelope like the engraved contour, twisted as the eye travels out.
          const theta =
            angle +
            0.61 * r +
            phase * 0.37 +
            0.046 * sin(angle * 3 + phase * 2) +
            0.05 * sin(2 * angle - phase);
          const k = petals * theta;
          const edge = 0.8 + 0.16 * cos(k) + 0.055 * sin(2 * k) + 0.022 * cos(3 * k);
          const depth = r / edge;
          const vein = folds * (depth + 0.045 * cos(k + depth * 4 + phase * 2)) - time * 1.02;
          const ridges = 0.5 + 0.5 * cos(vein * 2.6);
          const silk = 0.5 + 0.5 * cos(vein * 0.9 + sin(k + phase));
          const light = 0.5 + 0.5 * sin(k + depth * 3.1 + phase);
          const envelope = clamp(1.2 - Math.abs(depth - 0.91) * 2.05);
          const falloff = clamp((r - 0.16) * 5) * clamp((1.66 - r) * 3);
          const highlight = clamp(1 - Math.abs(sin(vein * 0.51)) * 5);
          brightness =
            falloff *
            (0.055 +
              0.12 * silk +
              envelope * (0.08 + 0.22 * ridges + 0.28 * silk + 0.2 * light + 0.38 * highlight) +
              pull * 1.16);
          if (layers.length > 1 && depth < 0.62 + 0.045 * cos(k + time * 0.7)) color = 1 - color;
          brightness *= clamp((entry * 1.82 - r) * 3);
        }
        if (mix > 0 && plate) {
          const i = 4 * (Math.floor((v + 1) * 72) * 144 + Math.floor((u + 1) * 72));
          const inside = Math.abs(u) < 1 && Math.abs(v) < 1;
          const value = inside ? plate[i + 3] / 255 : 0;
          brightness = brightness * (1 - mix) + mix * value;
          if (mix > 0.5 && inside) color = plate[i] > plate[i + 2] ? 1 : 0;
        }
        const glyph = Math.min(15, Math.round(brightness * 15.3));
        if (glyph > 0) ctx.drawImage(sheet, glyph * w, color * h, w, h, x, y, w, h);
      }
    }
  };
}
