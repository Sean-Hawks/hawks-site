import { useEffect, useRef } from "react";
import { samplePlate } from "./terminal-print";
import { printSurface } from "./print-surface";
import s from "./edition.module.css";

export default function Drift() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current!;
    const art = host.parentElement!;
    const original = art.querySelector<SVGSVGElement>("." + s.bloom)!;
    const spin = art.querySelector<HTMLElement>("." + s.spin)!;
    const sheet = spin.querySelector<HTMLCanvasElement>("." + s.glyphs)!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let pending = 0,
      alive = true,
      loading = false,
      ready = false;
    let surface: ReturnType<typeof printSurface> | undefined;
    let scatter = 0;
    function blend() {
      if (!scatter) art.style.removeProperty("--scatter");
      else if (ready) art.style.setProperty("--scatter", String(scatter));
    }
    function update() {
      pending = 0;
      const { top, width, bottom } = art.getBoundingClientRect();
      if (!width || bottom <= 0 || top > innerHeight) return;
      const p = Math.min(1, Math.max(0, (0.055 - top / width) / 0.88));
      if (reduced.matches || !p) {
        if (scatter) {
          scatter = 0;
          blend();
        }
        return;
      }
      if (!surface) {
        if (!loading && sheet.dataset.ready === "true") {
          loading = true;
          samplePlate(original)
            .then((pixels) => {
              if (!alive) return;
              surface = printSurface(host, { kind: "drift", pixels, sheet }, () => {
                ready = true;
                blend();
              });
              request();
            })
            .catch(() => {
              /* Keep the original vector print. */
            });
        }
        return;
      }
      const size = Math.min(1400, Math.round(width * Math.min(devicePixelRatio, 2)));
      const matrix = new DOMMatrixReadOnly(getComputedStyle(spin).transform);
      const angle = Math.atan2(matrix.b, matrix.a);
      surface.draw({ kind: "drift", size, p, angle, clipTop: Math.max(0, (-top * size) / width - 32) });
      const t = Math.min(1, p / 0.32);
      const next = t * t * (3 - 2 * t);
      if (next !== scatter) {
        scatter = next;
        blend();
      }
    }
    function request() {
      if (!pending) pending = requestAnimationFrame(update);
    }
    const glyphs = new MutationObserver(request);
    glyphs.observe(sheet, { attributes: true, attributeFilter: ["data-ready"] });
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    reduced.addEventListener("change", request);
    request();
    return () => {
      alive = false;
      glyphs.disconnect();
      surface?.dispose();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      reduced.removeEventListener("change", request);
      cancelAnimationFrame(pending);
      art.style.removeProperty("--scatter");
    };
  }, []);
  return <div ref={ref} className={s.drift} aria-hidden="true" />;
}
