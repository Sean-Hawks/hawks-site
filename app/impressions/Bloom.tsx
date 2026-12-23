"use client";

import { memo, useId, useMemo } from "react";
import type { Etching } from "../lib/print";
import s from "./edition.module.css";

export const pigments: Record<string, string[]> = {
  jade: ["#14217b", "#2543e6", "#2732fb", "#0856e0", "#3877ff"],
  purple: ["#4616a0", "#7847ff", "#bc85ff", "#7a49db", "#3333dd"],
  red: ["#bf2102", "#ff4229", "#ff8255", "#fc2843", "#fc4607"],
  blue: ["#142185", "#035ea9", "#1ebfc6", "#008eab", "#0845bf"],
  gold: ["#9c1810", "#f34811", "#ff7c21", "#fd542c", "#ec3022"],
  ochre: ["#d82f27", "#ff5c20", "#ffac38", "#fa5e24", "#e82937"],
};

export const accentFor = (layers: Etching[]) => pigments[layers.find((l) => l.turns)?.ink || "jade"][1];
const tau = Math.PI * 2;
const r = (n: number) => Math.round(n * 100) / 100;

// One continuous lobed outline per plate. Cubic tangents keep the curves
// smooth when enlarged, without storing thousands of points in the DOM.
function contour(p: number, skew: number) {
  const count = p * 14;
  function point(i: number) {
    const u = (tau * i) / count;
    const a = u + 0.07 * Math.sin(u * 2 + skew) + 0.045 * Math.sin(u * 3 - skew);
    const k = p * a;
    const radius =
      (0.78 + 0.18 * Math.cos(k) + 0.065 * Math.sin(2 * k) + 0.018 * Math.cos(k * 3)) *
      (1 + 0.042 * Math.cos(2 * u + skew) + 0.025 * Math.sin(3 * u + skew));
    return [Math.cos(u) * radius * 400, Math.sin(u) * radius * 400];
  }
  const path = ["M" + point(0).map(r).join(" ")];
  for (let i = 0; i < count; i++) {
    const a = point(i - 1),
      b = point(i),
      c = point(i + 1),
      d = point(i + 2);
    path.push(
      "C" +
        [
          b[0] + (c[0] - a[0]) / 6,
          b[1] + (c[1] - a[1]) / 6,
          c[0] - (d[0] - b[0]) / 6,
          c[1] - (d[1] - b[1]) / 6,
          ...c,
        ]
          .map(r)
          .join(" "),
    );
  }
  return path.join("") + "Z";
}

const Threads = memo(function Threads({
  layer,
  index,
  total,
  angle,
  mini,
}: {
  layer: Etching;
  index: number;
  total: number;
  angle: number;
  mini: boolean;
}) {
  const id = "plate" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const shape = useMemo(() => contour(layer.petals, angle), [layer.petals, angle]);
  const palette = pigments[layer.ink];
  const lines = mini ? Math.min(15, layer.turns) : layer.turns;
  // Each unit is a bundle of ink strokes, with a fractional last impression.
  const filaments = mini ? 1 : Math.min(5, Math.max(1, Math.round(84 / Math.max(1, lines))));
  const count = Math.ceil(lines) * filaments;
  const edge = Math.pow(0.28, index / Math.max(total - 1, 2));
  const inside = total === 1 ? 0.23 : total === 2 ? 0.45 : total === 3 ? 0.53 : 0.64;
  return (
    <>
      <defs>
        <path id={id} d={shape} pathLength="1" />
        <linearGradient id={id + "ink"} x1="0" y1="0" x2="1" y2="1">
          {palette.map((c, i) => (
            <stop key={i} offset={i / 4} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      {Array.from({ length: count }, (_, j) => {
        const t = count === 1 ? 1 : j / (count - 1);
        const scale = edge * (inside + (1 - inside) * t);
        const shift = (1 - t) * (((index % 2 ? -1 : 1) * 393) / layer.petals) + angle;
        const rest = lines - Math.floor(j / filaments);
        const weight = mini ? 10 : Math.min(2.3, 1.15 + edge * 0.35);
        return (
          <use
            key={j}
            href={"#" + id}
            fill="none"
            stroke={"url(#" + id + "ink)"}
            strokeWidth={r(weight / scale)}
            strokeDasharray={rest < 1 ? rest + " 1" : undefined}
            strokeOpacity={j % filaments === 0 ? 1 : 0.72}
            transform={"rotate(" + r(shift) + ") scale(" + scale.toFixed(5) + ")"}
          />
        );
      })}
    </>
  );
});

export const Bloom = memo(function Bloom({
  layers,
  date,
  active = -1,
  mini = false,
}: {
  layers: Etching[];
  date: string;
  active?: number;
  mini?: boolean;
}) {
  const count = layers.filter((l) => l.turns > 0).length;
  const marks = layers.reduce((n, l) => n + (l.marks || 0), 0);
  const angle = Number(date.slice(-2)) * 17;
  return (
    <svg
      className={s.bloom}
      viewBox={mini ? "-423 -423 846 846" : "-465 -465 930 930"}
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      {layers.map((l, i) => {
        const prior = layers.slice(0, i);
        const n = prior.filter((a) => a.turns > 0).length;
        const offset = prior.reduce((a, b) => a + (b.marks || 0), 0);
        return (
          <g key={i} className={s.layer} opacity={active < 0 || active === i ? 1 : 0.07}>
            {l.marks
              ? Array.from({ length: l.marks }, (_, j) => (
                  <g
                    key={j}
                    transform={
                      "rotate(" +
                      (((offset + j) * 360) / marks + angle) +
                      ") translate(0 " +
                      (count ? -424 : -260) +
                      ")"
                    }
                    fill={pigments[l.ink][1]}
                  >
                    <circle r={mini ? 32 : 13} />
                    <circle r={mini ? 17 : 8} fill="white" />
                    <circle r={mini ? 10 : 5} />
                  </g>
                ))
              : l.turns > 0 && (
                  <Threads layer={l} index={n} total={count} mini={mini} angle={angle + i * 30} />
                )}
          </g>
        );
      })}
    </svg>
  );
});

export const Register = memo(function Register() {
  return (
    <svg className={s.register} aria-hidden="true" viewBox="-465 -465 930 930" fill="none">
      <g stroke="currentColor" opacity=".36">
        <circle r="427" strokeWidth=".75" strokeDasharray="1 6" />
        <circle r="280" strokeWidth=".6" strokeDasharray="3 10" />
        {Array.from({ length: 144 }, (_, i) => (
          <path
            key={i}
            d={i % 6 ? "M0 -443v5" : "M0 -451v15"}
            transform={"rotate(" + i * 2.5 + ")"}
            strokeWidth={i % 6 ? 1 : 1.7}
          />
        ))}
        {[-1, 1].flatMap((x) =>
          [-1, 1].map((y) => (
            <path
              className={s.cross}
              key={x + "-" + y}
              transform={"translate(" + x * 399 + " " + y * 399 + ")"}
              strokeWidth="1.6"
              d="M-9 0H9M0 -9V9"
            />
          )),
        )}
      </g>
    </svg>
  );
});
