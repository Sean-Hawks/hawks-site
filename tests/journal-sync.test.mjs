import test from "node:test";
import assert from "node:assert/strict";
import worker from "../stats-worker/worker.mjs";

test("journal keeps only day totals and derived practice, separately from stats", async () => {
  const kv = new Map([["current", "unchanged"]]);
  const env = { WRITE_TOKEN: "test", STATS: {
    get: key => kv.get(key),
    put(key, value, opts) {
      assert.equal(opts.expirationTtl, 86400);
      kv.set(key, value);
    },
  }};
  const url = "https://example.com/v1/journal";
  const get = () => worker.fetch(new Request(url), env);
  const put = (data, token="test") => worker.fetch(new Request(url, {
    method: "PUT", headers: {Authorization: "Bearer " + token}, body: JSON.stringify(data),
  }), env);
  const date = "2026-01-01";
  const day = {date, metrics: {steps: 0, sessions: 1, focusSeconds: 25, sleep: 420, raw: "private"},
    groups: [{label: "Music", count: 1, timed: 1, minutes: 15, note: "private"}]};
  const data = {days: [day], issues: [], branches: [{topic: "sound", label: "Music", derived: true,
    nodes: [{name: "Piano", activity: [{date, minutes: 15, id: "private"}], children: ["private"]}]}]};
  assert.equal((await get()).status, 503);
  assert.equal((await put(data, "wrong")).status, 401);
  assert.equal((await put(data)).status, 204);
  const saved = await (await get()).text();
  assert.ok(!saved.includes("private"));
  assert.equal(JSON.parse(saved).days[0].metrics.steps, 0);
  assert.equal(JSON.parse(saved).days[0].metrics.focusSeconds, 25);
  for (const patch of [{days:[day,day]}, {issues:["sleep"]}, {branches:[{...data.branches[0],derived:false}]},
    {days:[{...day, metrics:{sessions:0,steps:-5}}]}]) {
    assert.equal((await put({...data, ...patch})).status, 400);
  }
  assert.equal(await (await get()).text(), saved);
  assert.equal(kv.get("current"), "unchanged");
});
