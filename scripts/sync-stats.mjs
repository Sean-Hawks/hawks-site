import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

async function request(url, headers = {}) {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const recent = (rows) => rows.sort((a, b) => b.time - a.time).slice(0, 5);
const duration = (mins) =>
  Number.isFinite(mins) && mins >= 0
    ? mins < 60
      ? `${Math.round(mins)} 分鐘`
      : `${+(mins / 60).toFixed(1)} 小時`
    : "";

export function consoles(platform, data) {
  const nintendo = platform === "Nintendo";
  const games = nintendo ? data.playHistories : data.titles;
  const hidden = new Set(
    (data.hiddenTitleList ?? []).map((t) => t.titleId ?? t),
  );
  return recent(
    games
      .filter((g) => !hidden.has(g.titleId))
      .map((g) => {
        const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(
          g.playDuration,
        );
        const minutes = nintendo
          ? g.totalPlayedMinutes
          : match
            ? Number(match[1] || 0) * 60 +
              Number(match[2] || 0) +
              Number(match[3] || 0) / 60
            : undefined;
        return {
          title: nintendo ? g.titleName : g.localizedName || g.name,
          detail: duration(minutes),
          time:
            Date.parse(nintendo ? g.lastPlayedAt : g.lastPlayedDateTime) || 0,
        };
      }),
  ).map(({ title, detail }) => ({ title, detail }));
}

export function localSteam(vdf) {
  const start = /"apps"\s*\{/i.exec(vdf);
  if (!start) throw new Error("Steam format");
  const games = [];
  let depth = 0,
    game,
    key;
  // Steam can put cloud/autocloud blocks between LastPlayed and Playtime.
  const body = vdf.slice(start.index + start[0].length);
  for (const [token, value] of body.matchAll(/"((?:\\.|[^"\\])*)"|[{}]/g)) {
    if (token === "{") {
      if (depth === 0 && /^\d+$/.test(key)) game = { id: key };
      depth++;
      key = undefined;
    } else if (token === "}") {
      if (depth === 0) break;
      depth--;
      key = undefined;
      if (depth === 0) {
        if (game?.time > 0 && game.minutes > 0) games.push(game);
        game = undefined;
      }
    } else if (key === undefined) key = value;
    else {
      if (depth === 1 && game) {
        if (/^LastPlayed$/i.test(key)) game.time = Number(value);
        if (/^Playtime$/i.test(key)) game.minutes = Number(value);
      }
      key = undefined;
    }
  }
  return recent(games);
}

async function steam(env) {
  if (env.STEAM_API_KEY && /^\d{17}$/.test(env.STEAM_ID)) {
    const query = new URLSearchParams({
      key: env.STEAM_API_KEY,
      steamid: env.STEAM_ID,
      count: "5",
    });
    const { response } = await request(
      "https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?" +
        query,
    );
    if (response.total_count === 0) return [];
    return response.games.map((g) => ({
      title: g.name,
      detail: duration(g.playtime_forever),
      href: `https://store.steampowered.com/app/${g.appid}/`,
    }));
  }
  const file =
    env.STEAM_LOCAL_FILE ||
    join(
      homedir(),
      "Library/Application Support/Steam/userdata",
      env.STEAM_LOCAL_USER,
      "config/localconfig.vdf",
    );
  const games = localSteam(await readFile(file, "utf8"));
  if (!games.length) throw new Error("Steam cache unavailable");
  return Promise.all(
    games.map(async ({ id, minutes }) => {
      const href = `https://store.steampowered.com/app/${id}/`;
      const info = await request(
        `https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic&l=tchinese`,
      ).catch(() => null);
      return {
        title: info?.[id]?.data?.name || `Steam #${id}`,
        detail: duration(minutes),
        href,
      };
    }),
  );
}

export function tracks(items, ranking = false) {
  return items.slice(0, 5).map(({ track, streams }) => {
    const id = track.externalIds?.spotify?.[0] ?? track.id;
    const artists = track.artists.map((a) => a.name).join("、");
    return {
      title: track.name,
      detail:
        ranking && Number.isFinite(streams)
          ? `${artists} · ${streams} 次`
          : artists,
      href: /^[a-zA-Z0-9]{22}$/.test(id)
        ? `https://open.spotify.com/track/${id}`
        : undefined,
    };
  });
}

export async function consoleHistory(name, token) {
  const nintendo = name === "Nintendo";
  const data = await request(
    nintendo
      ? "https://app-api.znej.nintendo.com/api/v2.0/users/me/play_histories"
      : "https://m.np.playstation.com/api/gamelist/v2/users/me/titles?limit=5",
    {
      Authorization: "Bearer " + token,
      ...(nintendo ? { "Gentry-Locale": "en-GB" } : {}),
    },
  );
  return consoles(name, data);
}

export async function sync(env, useKeychain = false, selected) {
  const sources = {};
  const user = env.STATSFM_USER;
  const stats = (path) =>
    request(
      `https://api.stats.fm/api/v1/users/${encodeURIComponent(user)}/${path}`,
    );
  if (user) {
    sources["stats.fm"] = async () =>
      tracks((await stats("top/tracks?range=weeks&limit=5")).items, true);
    sources.Spotify = async () =>
      tracks(
        (await stats("streams/recent?limit=20")).items.filter(
          (t) => t.platform === "SPOTIFY",
        ),
      );
  }
  if (env.SPOTIFY_ACCESS_TOKEN) {
    sources.Spotify = async () =>
      tracks(
        (
          await request(
            "https://api.spotify.com/v1/me/player/recently-played?limit=5",
            { Authorization: "Bearer " + env.SPOTIFY_ACCESS_TOKEN },
          )
        ).items,
      );
  }
  if (env.STEAM_LOCAL_FILE || env.STEAM_LOCAL_USER || env.STEAM_API_KEY)
    sources.Steam = () => steam(env);
  for (const name of ["Nintendo", "PlayStation"]) {
    const key = name.toUpperCase();
    const file = env[key + "_FILE"];
    const token = env[key + "_ACCESS_TOKEN"];
    if (file)
      sources[name] = async () =>
        consoles(name, JSON.parse(await readFile(file, "utf8")));
    else if (token) sources[name] = () => consoleHistory(name, token);
    else if (useKeychain)
      sources[name] = async () => {
        const { localToken } = await import("./stats-auth.mjs");
        const access = await localToken(name);
        return access ? consoleHistory(name, access) : null;
      };
  }
  const result = {};
  await Promise.all(
    Object.entries(sources).map(async ([name, load]) => {
      if (selected && !selected.includes(name)) return;
      try {
        const rows = await load();
        if (rows === null) return;
        if (rows.some((r) => typeof r.title !== "string" || !r.title))
          throw new Error("format");
        result[name] = {
          rows,
          viaStats: name === "Spotify" && !env.SPOTIFY_ACCESS_TOKEN,
        };
        console.log(name, rows.length);
      } catch (error) {
        console.warn(
          name,
          /^HTTP \d+$/.test(error.message)
            ? error.message
            : "同步失敗，請檢查連線或資料格式",
        );
      }
    }),
  );
  return result;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const platforms = await sync(
    process.env,
    process.platform === "darwin" && !process.env.CI,
  );
  if (!Object.keys(platforms).length) {
    console.error("未取得資料，保留原有快照。");
    process.exitCode = 1;
  } else {
    await mkdir(".activity", { recursive: true });
    await writeFile(
      ".activity/temp.json",
      JSON.stringify({ updated: new Date().toISOString(), platforms }, null, 2),
      { mode: 0o600 },
    );
    await rename(".activity/temp.json", ".activity/stats.json");
  }
}
