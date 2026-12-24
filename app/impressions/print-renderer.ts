import type { openingScene, Point } from "./terminal-print";

type Surface = HTMLCanvasElement | OffscreenCanvas;
type Opening = Omit<ReturnType<typeof openingScene>, "sheet">;
export type Scene = Opening | { kind: "drift"; pixels: Uint8ClampedArray };
type Sheet = HTMLCanvasElement | ImageBitmap;
type OpeningFrame = {
  kind: "opening";
  time: number;
  pointer: Point;
  exit: number;
  target: DOMRect;
  pixels?: Uint8ClampedArray;
};
type DriftFrame = { kind: "drift"; p: number; size: number; angle: number; clipTop: number };
export type Frame = OpeningFrame | DriftFrame;
export type Setup = { canvas: OffscreenCanvas; scene: Scene; sheet: ImageBitmap };

export function renderer(canvas: Surface, scene: Scene, sheet: Sheet) {
  if (scene.kind === "opening") {
    const draw = field(canvas, scene, sheet);
    return (frame: Frame) => {
      if (frame.kind === "opening") draw(frame);
    };
  }
  const draw = drift(canvas, scene.pixels, sheet);
  return (frame: Frame) => {
    if (frame.kind === "drift") draw(frame);
  };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
function field(canvas: Surface, { width, height, ratio, w, h, layers, day }: Opening, sheet: Sheet) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false })! as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const ink = layers.find((l) => l.turns) ?? layers[0];
  const petals = ink?.petals ?? 7;
  const seed = day * 0.37;
  const hot = ["red", "ochre", "gold"].includes(ink?.ink);
  const folds = 10 + Math.round((ink?.turns ?? 0) * 0.2);
  const base = Math.min(Math.max(width, height) * 0.53, Math.min(width, height) * 0.9);
  const { sin, cos, atan2, sqrt } = Math;

  let plate: Uint8ClampedArray | undefined;
  return function draw({ time, pointer, exit, target, pixels }: OpeningFrame) {
    if (pixels) plate = pixels;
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
    // Outside the sampled plate the final phase is completely blank.
    const left = mix === 1 ? Math.max(0, Math.floor((cx - zoom) / w) * w) : 0;
    const right = mix === 1 ? Math.min(width, cx + zoom) : width;
    for (let y = 0; y < height; y += h) {
      for (let x = left; x < right; x += w) {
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
          if ((r >= 1.66 || r <= 0.16 || r >= entry * 1.82) && !mix) continue;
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

function ease(t: number) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

function drift(canvas: Surface, pixels: Uint8ClampedArray, sheet: Sheet) {
  const ctx = canvas.getContext("2d")! as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const cells: { i: number; j: number; radius: number; theta: number; x: number; y: number }[] = [];
  for (let j = 0; j < 144; j += 2)
    for (let i = 0; i < 144; i++) {
      const k = (j * 144 + i) * 4 + 3;
      if (Math.max(pixels[k], pixels[k + 576]) < 14) continue;
      const x = (i + 0.5) / 144 - 0.5,
        y = (j + 1) / 144 - 0.5;
      const radius = Math.hypot(x, y);
      const theta = Math.atan2(y, x);
      cells.push({ i, j, radius, theta, x, y });
    }

  return function draw({ p, size, angle, clipTop }: DriftFrame) {
    if (canvas.width !== size) canvas.width = canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    const unwrap = ease((p - 0.13) / 0.72);
    const twist = 3.9 * Math.sin(Math.PI * p);
    const unit = size / 144;
    for (const { i, j, radius, theta, x, y } of cells) {
      const a = theta + angle + twist * (0.68 - radius);
      const sx = radius * Math.cos(a),
        sy = radius * Math.sin(a);
      const wave = 0.095 * Math.sin(x * 11 + 2.5 * p + y * 4) + 0.045 * Math.cos(x * 8 - y * 5 - p * 7);
      const tx = 0.5 + sx * (1 - unwrap) + x * unwrap;
      const ty = 0.5 + sy * (1 - unwrap) + unwrap * (0.24 + y * 0.26 + wave) + p * 0.093;
      if (ty * size + unit < clipTop || ty * size - unit > size) continue;
      ctx.drawImage(sheet, i * 12, j * 12, 12, 24, tx * size - unit / 2, ty * size - unit, unit, 2 * unit);
    }
  };
}
