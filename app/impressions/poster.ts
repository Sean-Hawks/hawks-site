import type { Etching } from "../lib/print";
import { samplePlate } from "./terminal-print";
import { drawGlyphs } from "./GlyphPlate";
import { pigments } from "./Bloom";

export async function savePoster(
  svg: SVGSVGElement,
  marks: Element,
  date: string,
  layers: Etching[],
  ascii = false,
  catalog = false,
) {
  const root = svg.cloneNode(true) as SVGSVGElement;

  root.querySelectorAll("g[opacity]").forEach((g) => {
    if (g.getAttribute("opacity") === "0.07") g.setAttribute("opacity", "1");
  });
  const ink = ascii ? "#eaeef5" : "#11121a";
  let glyphs: HTMLCanvasElement | undefined;
  if (ascii) {
    glyphs = document.createElement("canvas");
    glyphs.width = glyphs.height = 1728;
    drawGlyphs(glyphs, await samplePlate(root));
    root.replaceChildren();
  }
  root.prepend(marks.cloneNode(true));
  root.setAttribute("width", "2000");
  root.setAttribute("height", "2000");
  root.setAttribute("color", ink);
  const address = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const art = new Image();
    art.src = address;
    await Promise.all([art.decode(), document.fonts.ready]);
    const canvas = document.createElement("canvas");
    canvas.width = 2160;
    const rows = Math.ceil(layers.length / 3);
    canvas.height = 2700 + Math.max(0, rows - 2) * 110;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = ascii ? "#090b0f" : "#f8f7f2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    ctx.font = ascii ? "bold 92px JetBrains, monospace" : "118px Instrument, Georgia, serif";
    ctx.fillText("Hawks.tw", 110, 170);
    ctx.textAlign = "right";
    ctx.font = "46px monospace";
    ctx.fillText(date.replaceAll("-", "."), 2050, 113);
    ctx.font = "28px monospace";
    ctx.fillText(ascii ? "TAIPEI   /   ASCII PRINT" : catalog ? "TAIPEI   /   SITE PRINT" : "TAIPEI   /   DAILY PRINT", 2050, 167);
    ctx.fillRect(110, 220, 1940, 2);
    ctx.drawImage(art, 80, 260, 2000, 2000);
    if (glyphs) {
      ctx.save();
      ctx.filter = "brightness(1.85) saturate(.8)";
      ctx.drawImage(glyphs, 80, 260, 2000, 2000);
      ctx.restore();
    }
    ctx.fillRect(110, 2300, 1940, 2);
    ctx.textAlign = "center";
    ctx.font = ascii ? "bold 70px JetBrains, monospace" : "italic 82px Instrument, serif";
    ctx.fillText(date.slice(-2), 1080, 1288);
    layers.forEach((l, i) => {
      const columns = Math.min(3, layers.length - 3 * Math.floor(i / 3));
      const x = 110 + (1940 / columns) * ((i % 3) + 0.5);
      const y = 2410 + Math.floor(i / 3) * 110;
      ctx.fillStyle = pigments[l.ink][1];
      ctx.beginPath();
      ctx.arc(x, y - 40, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.font = "36px system-ui, sans-serif";
      ctx.fillText(l.label + "   " + l.value, x, y + 17);
    });
    ctx.font = ascii ? "44px JetBrains, monospace" : "italic 58px Instrument, serif";
    ctx.fillText("Daily Impressions", 1080, canvas.height - 55);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw Error("PNG");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Hawks-" + date + (ascii ? "-ASCII" : "") + ".png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } finally {
    URL.revokeObjectURL(address);
  }
}
