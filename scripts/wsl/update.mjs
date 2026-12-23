import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { sync } from "../sync-stats.mjs";
import { renew } from "../stats-auth.mjs";

const minutes = { Spotify: 5, "stats.fm": 60, Steam: 30, Nintendo: 60 };
export function due(previous, enabled, now) {
  return enabled.filter((name) => {
    const last = Date.parse(previous[name]?.updated);
    return (
      !Number.isFinite(last) ||
      now < last ||
      now - last >= minutes[name] * 60000 - 20000
    );
  });
}
export function merge(previous, fresh, enabled, updated) {
  const platforms = {};
  for (const name of enabled) {
    if (fresh[name]) platforms[name] = { ...fresh[name], updated };
    else if (previous[name]) platforms[name] = previous[name];
  }
  return {
    updated: Object.values(platforms)
      .map((p) => p.updated)
      .sort()
      .at(-1),
    platforms,
  };
}

async function run() {
  const env = { ...process.env };
  const enabled = [];
  if (env.STATSFM_USER) enabled.push("Spotify", "stats.fm");
  if (env.STEAM_LOCAL_FILE) enabled.push("Steam");
  if (env.NINTENDO_SESSION_FILE) enabled.push("Nintendo");
  const path = ".activity/stats.json";
  let previous = {};
  try {
    previous = JSON.parse(await readFile(path, "utf8")).platforms;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const selected = process.argv.includes("--force")
    ? enabled
    : due(previous, enabled, Date.now());
  if (selected.includes("Nintendo")) {
    try {
      const secret = (await readFile(env.NINTENDO_SESSION_FILE, "utf8")).trim();
      env.NINTENDO_ACCESS_TOKEN = (await renew("Nintendo", secret)).access;
    } catch {
      console.error("Nintendo 授權更新失敗");
    }
  }
  const fresh = await sync(env, false, selected);
  const snapshot = merge(previous, fresh, enabled, new Date().toISOString());
  await mkdir(".activity", { recursive: true, mode: 0o700 });
  await writeFile(path + ".tmp", JSON.stringify(snapshot), { mode: 0o600 });
  await rename(path + ".tmp", path);
  if (env.STATS_PUBLISH_FILE && snapshot.updated) {
    const token = (await readFile(env.STATS_PUBLISH_FILE, "utf8")).trim();
    const response = await fetch(
      "https://hawks-stats-live.sean-hawks.workers.dev/v1/stats",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(snapshot),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw Error();
    console.log("Published", snapshot.updated);
  }
  if (selected.some((name) => !fresh[name])) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  run().catch(() => {
    console.error("WSL 同步失敗");
    process.exitCode = 1;
  });
