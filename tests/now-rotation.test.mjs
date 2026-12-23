import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(fs.readFileSync(new URL("../app/now/feeds.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function load(payload, ok = true) {
  const exports = {};
  const fetch = async (_, options) => {
    assert.equal(options.credentials, "omit");
    return { ok, json: async () => payload };
  };
  vm.runInNewContext(code, { exports, fetch, AbortSignal });
  return exports;
}

const updated = "2026-01-01T00:00:00Z";
const row = {
  title: "Track A",
  detail: "Artist",
  href: "https://open.spotify.com/track/1234567890123456789012",
};

test("Now keeps repeat listens in order and omits missing platforms", async () => {
  const { getRotation } = load({
    platforms: {
      Spotify: { updated, rows: [row, row], viaStats: true },
      Nintendo: { updated, rows: [] },
      Steam: { updated: "invalid", rows: [row] },
      Other: { updated, rows: [row] },
    },
  });
  const data = await getRotation();
  assert.deepEqual(Object.keys(data), ["Spotify"]);
  assert.equal(data.Spotify.rows.length, 2);
  assert.equal(data.Spotify.rows[1].href, row.href);
  assert.equal(data.Spotify.viaStats, true);
});

test("Now drops invalid links and never uses arbitrary thumbnail hosts", async () => {
  const { getRotation } = load({
    platforms: {
      Spotify: {
        updated,
        rows: [null, { ...row, href: "https://example.org/" }, { title: false }],
      },
    },
  });
  const data = await getRotation();
  assert.equal(data.Spotify.rows.length, 1);
  assert.equal(data.Spotify.rows[0].href, undefined);
  const { coverFor } = load({ thumbnail_url: "https://example.org/image/abc" });
  assert.equal(await coverFor(row, new AbortController().signal), undefined);
});

test("failed and empty refreshes reject instead of overwriting the previous snapshot", async () => {
  await assert.rejects(load({}, false).getRotation());
  await assert.rejects(load({ platforms: {} }).getRotation());
});
