import { publicJournal } from "./journal.mjs";

const names = ["Spotify", "stats.fm", "Nintendo", "Steam"];
function validate(input) {
  const platforms = {};
  for (const name of names) {
    const data = input.platforms[name];
    if (!data) continue;
    const updated = new Date(data.updated).toISOString();
    if (!Array.isArray(data.rows) || data.rows.length > 5) throw Error();
    const rows = data.rows.map(({ title, detail, href }) => {
      if (typeof title !== "string" || !title || typeof detail !== "string")
        throw Error();
      if (
        href !== undefined &&
        !/^https:\/\/(open\.spotify\.com\/track\/[a-zA-Z0-9]{22}|store\.steampowered\.com\/app\/\d+\/)$/.test(
          href,
        )
      )
        throw Error();
      return { title, detail, href };
    });
    platforms[name] = { updated, rows, viaStats: data.viaStats === true };
  }
  const updated = Object.values(platforms)
    .map((p) => p.updated)
    .sort()
    .at(-1);
  if (!updated) throw Error();
  return { updated, platforms };
}

const worker = {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const journal = path === "/v1/journal";
    const key = journal ? "journal:v1" : "current";
    if (!journal && path !== "/v1/stats")
      return new Response(null, { status: 404 });
    if (request.method === "PUT") {
      if (
        !env.WRITE_TOKEN ||
        request.headers.get("Authorization") !== "Bearer " + env.WRITE_TOKEN
      )
        return new Response(null, { status: 401 });
      if (Number(request.headers.get("Content-Length")) > 32768)
        return new Response(null, { status: 413 });
      let value;
      try {
        value = (journal ? publicJournal : validate)(await request.json());
      } catch {
        return new Response(null, { status: 400 });
      }
      if (journal) await env.STATS.put(key, JSON.stringify(value), { expirationTtl: 86400 });
      else await env.STATS.put(key, JSON.stringify(value));
      return new Response(null, { status: 204 });
    }
    if (request.method !== "GET") return new Response(null, { status: 405 });
    const snapshot = await env.STATS.get(key);
    return new Response(snapshot, {
      status: snapshot ? 200 : 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        ...(journal && { "X-Robots-Tag": "noindex" }),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": snapshot ? "public, max-age=60" : "no-store",
      },
    });
  },
};

export default worker;
