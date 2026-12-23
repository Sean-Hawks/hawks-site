import { useEffect, useRef } from "react";
import { samplePlate } from "./terminal-print";
import { drawGlyphs } from "./GlyphPlate";
import s from "./edition.module.css";

function ease(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// Each non-empty cell in the daily print gets one reversible path.
// Keep the ink on a separate sheet so scrolling needs no font rasterization.
function prepare(pixels: Uint8ClampedArray) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 1728;
  drawGlyphs(sheet, pixels);
  const cells = [];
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
  return { sheet, cells };
}

export default function Drift() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const art = canvas.parentElement!;
    const original = art.querySelector<SVGSVGElement>("." + s.bloom)!;
    const spin = art.querySelector<HTMLElement>("." + s.spin)!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let pending = 0,
      alive = true,
      loading = false;
    let plate: ReturnType<typeof prepare> | undefined;
    const context = canvas.getContext("2d");
    if (!context) return;
    function update() {
      pending = 0;
      const { top, width, bottom } = art.getBoundingClientRect();
      if (!width || bottom <= 0 || top > innerHeight) return;
      const p = Math.min(1, Math.max(0, (0.055 - top / width) / 0.88));
      if (reduced.matches || !p) {
        art.style.removeProperty("--scatter");
        return;
      }
      if (!plate) {
        if (!loading) {
          loading = true;
          samplePlate(original)
            .then((data) => {
              if (!alive) return;
              plate = prepare(data);
              request();
            })
            .catch(() => {
              /* Keep the original vector print. */
            });
        }
        return;
      }
      const size = Math.min(1400, Math.round(width * Math.min(devicePixelRatio, 2)));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const ctx = context!;
      ctx.clearRect(0, 0, size, size);
      const matrix = new DOMMatrixReadOnly(getComputedStyle(spin).transform);
      const angle = Math.atan2(matrix.b, matrix.a);
      const unwrap = ease((p - 0.13) / 0.72);
      const twist = 3.9 * Math.sin(Math.PI * p);
      const unit = size / 144;
      for (const { i, j, radius, theta, x, y } of plate.cells) {
        const a = theta + angle + twist * (0.68 - radius);
        const sx = radius * Math.cos(a),
          sy = radius * Math.sin(a);
        const wave = 0.095 * Math.sin(x * 11 + 2.5 * p + y * 4) + 0.045 * Math.cos(x * 8 - y * 5 - p * 7);
        const tx = 0.5 + sx * (1 - unwrap) + x * unwrap;
        const ty = 0.5 + sy * (1 - unwrap) + unwrap * (0.24 + y * 0.26 + wave) + p * 0.093;
        ctx.drawImage(
          plate.sheet,
          i * 12,
          j * 12,
          12,
          24,
          tx * size - unit / 2,
          ty * size - unit,
          unit,
          2 * unit,
        );
      }
      art.style.setProperty("--scatter", String(ease(p / 0.32)));
    }
    function request() {
      if (!pending) pending = requestAnimationFrame(update);
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    reduced.addEventListener("change", request);
    request();
    return () => {
      alive = false;
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      reduced.removeEventListener("change", request);
      cancelAnimationFrame(pending);
      art.style.removeProperty("--scatter");
    };
  }, []);
  return <canvas ref={ref} className={s.drift} aria-hidden="true" />;
}
