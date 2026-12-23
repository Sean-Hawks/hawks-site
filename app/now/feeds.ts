// Read the same public snapshot as /stats/. No device credentials or personal journal data.
const endpoint = "https://hawks-stats-live.sean-hawks.workers.dev/v1/stats";

export const sources = {
  Spotify: "最近聽的",
  "stats.fm": "四週排行",
  Nintendo: "Nintendo",
  Steam: "Steam",
};
export type Source = keyof typeof sources;
export type Entry = { title: string; detail: string; href?: string };
export type Rotation = Partial<Record<Source, { updated: string; viaStats: boolean; rows: Entry[] }>>;

export async function getRotation(): Promise<Rotation> {
  const res = await fetch(endpoint, { credentials: "omit", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw Error("Stats unavailable");
  const { platforms } = await res.json();
  const result: Rotation = {};
  for (const name of Object.keys(sources) as Source[]) {
    const source = platforms?.[name];
    if (!Array.isArray(source?.rows) || !Number.isFinite(Date.parse(source.updated))) continue;
    const rows: Entry[] = [];
    for (const row of source.rows.slice(0, 5)) {
      if (typeof row?.title !== "string" || !row.title || typeof row.detail !== "string") continue;
      const href =
        typeof row.href === "string" &&
        /^https:\/\/(open\.spotify\.com\/track\/[a-zA-Z0-9]{22}|store\.steampowered\.com\/app\/\d+\/)$/.test(
          row.href,
        )
          ? row.href
          : undefined;
      rows.push({ title: row.title, detail: row.detail, href });
    }
    if (rows.length) result[name] = { updated: source.updated, viaStats: source.viaStats === true, rows };
  }
  if (!Object.keys(result).length) throw Error("No recent activity");
  return result;
}

export async function coverFor(entry: Pick<Entry, "title" | "href">, signal: AbortSignal) {
  if (entry.href?.startsWith("https://open.spotify.com/")) {
    const res = await fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent(entry.href), {
      credentials: "omit",
      signal,
    });
    if (!res.ok) return;
    const { thumbnail_url: url } = await res.json();
    if (
      typeof url === "string" &&
      /^https:\/\/(i\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com)\/image\/[a-z0-9]+$/.test(url)
    )
      return url;
  }
  const id = entry.href?.match(/\/app\/(\d+)\//)?.[1];
  if (id)
    return (
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" + id + "/library_600x900.jpg"
    );
  if (entry.title === "The Legend of Zelda: Ocarina of Time")
    return "/images/library/zelda-ocarina-of-time-switch-2.webp";
}
