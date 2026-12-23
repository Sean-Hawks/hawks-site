import test from "node:test";
import assert from "node:assert/strict";
import { due, merge } from "../scripts/wsl/update.mjs";
import { localSteam } from "../scripts/sync-stats.mjs";
import worker from "../stats-worker/worker.mjs";

test("Windows Steam cloud metadata does not hide playtime or override the game", () => {
  assert.deepEqual(
    localSteam(
      '"apps" { "21" { "LastPlayed" "101" "cloud" { "Playtime" "77" } "Playtime" "210" } } "99" { "LastPlayed" "102" "Playtime" "1" }',
    ),
    [{ id: "21", time: 101, minutes: 210 }],
  );
});
test("WSL schedules each platform and preserves the last successful result", () => {
  const now = Date.now(),
    updated = new Date(now - 600000).toISOString();
  const previous = {
    Steam: { updated },
    Spotify: { updated },
    Nintendo: { updated },
  };
  const enabled = ["Spotify", "Steam", "Nintendo", "stats.fm"];
  assert.deepEqual(due(previous, enabled, now), ["Spotify", "stats.fm"]);
  const snapshot = merge(
    previous,
    { Spotify: { rows: [] } },
    ["Spotify", "Steam"],
    new Date(now).toISOString(),
  );
  assert.deepEqual(snapshot.platforms.Steam, previous.Steam);
  assert.ok(!snapshot.platforms.Nintendo);
});
test("public activity API authorizes writes and omits unknown fields", async () => {
  let data;
  const env = {
    WRITE_TOKEN: "test",
    STATS: {
      put: (_, v) => {
        data = v;
      },
      get: () => data,
    },
  };
  const url = "https://example.org/v1/stats";
  const put = (row, authorization) =>
    worker.fetch(
      new Request(url, {
        method: "PUT",
        headers: { authorization },
        body: JSON.stringify({
          platforms: {
            Steam: {
              updated: new Date().toISOString(),
              rows: [row],
              secret: "hidden",
            },
          },
        }),
      }),
      env,
    );
  assert.equal((await put({}, "")).status, 401);
  assert.equal(
    (
      await put(
        { title: "Game", detail: "", href: "javascript:alert()" },
        "Bearer test",
      )
    ).status,
    400,
  );
  assert.equal(
    (await put({ title: "Game", detail: "", private: "hidden" }, "Bearer test"))
      .status,
    204,
  );
  const result = await worker.fetch(new Request(url), env);
  assert.doesNotMatch(await result.text(), /hidden/);
});
