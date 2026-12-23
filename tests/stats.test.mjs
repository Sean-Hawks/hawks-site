import assert from "node:assert/strict";
import test from "node:test";
import { consoles, localSteam, tracks, sync } from "../scripts/sync-stats.mjs";

test("Nintendo drops hidden games and sorts by last session", () => {
  assert.deepEqual(
    consoles("Nintendo", {
      hiddenTitleList: ["x"],
      playHistories: [
        { titleId: "x", titleName: "hidden" },
        {
          titleName: "Old",
          lastPlayedAt: "2025-10-11",
          totalPlayedMinutes: 37,
        },
        {
          titleName: "New",
          lastPlayedAt: "2026-03-20",
          totalPlayedMinutes: 90,
        },
      ],
    }),
    [
      { title: "New", detail: "1.5 小時" },
      { title: "Old", detail: "37 分鐘" },
    ],
  );
});

test("PlayStation uses localized names and converts ISO duration", () => {
  assert.deepEqual(
    consoles("PlayStation", {
      titles: [
        {
          name: "Game",
          localizedName: "遊戲",
          playDuration: "PT3H30M22S",
          lastPlayedDateTime: "2025-10-09T01:00:00Z",
        },
      ],
    }),
    [{ title: "遊戲", detail: "3.5 小時" }],
  );
});

test("Steam keeps lifetime minutes and most recent order", () => {
  assert.deepEqual(
    localSteam(
      '"apps" { "80" { "LastPlayed" "9" "Playtime" "300" } "40" { "LastPlayed" "10" "Playtime2wks" "5" "Playtime" "89" } }',
    ),
    [
      { id: "40", time: 10, minutes: 89 },
      { id: "80", time: 9, minutes: 300 },
    ],
  );
});

test("Spotify and stats.fm share links and exclude private fields", () => {
  const id = "a".repeat(22);
  const track = {
    name: "Title",
    artists: [{ name: "Singer" }],
    id,
    extra: "private",
  };
  const [direct] = tracks([{ track }]);
  const [rank] = tracks(
    [
      {
        track: { ...track, id: 9, externalIds: { spotify: [id] } },
        streams: 5,
      },
    ],
    true,
  );
  assert.equal(direct.href, "https://open.spotify.com/track/" + id);
  assert.deepEqual(rank, { ...direct, detail: "Singer · 5 次" });
  assert.ok(!JSON.stringify(rank).includes("private"));
});

test("one unavailable provider does not break other providers", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.includes("nintendo")) return new Response(null, { status: 401 });
    assert.equal(options.headers.Authorization, "Bearer ps");
    return Response.json({ titles: [{ name: "Game", playDuration: "PT15M" }] });
  });
  const data = await sync({
    NINTENDO_ACCESS_TOKEN: "n",
    PLAYSTATION_ACCESS_TOKEN: "ps",
  });
  assert.deepEqual(Object.keys(data), ["PlayStation"]);
  assert.equal(data.PlayStation.rows[0].detail, "15 分鐘");
});
