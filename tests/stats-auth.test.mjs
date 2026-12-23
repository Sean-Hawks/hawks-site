import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { begin, exchange, localToken } from "../scripts/stats-auth.mjs";

for (const name of ["Nintendo", "PlayStation"]) {
  test(name + " checks the exact redirect and per-login state", () => {
    const { url, parse, verifier } = begin(name);
    const p = url.searchParams;
    const n = name === "Nintendo";
    const endpoint =
      p.get("redirect_uri") + (n ? "#session_token_code=" : "/?code=");
    const callback = endpoint + "ok&state=" + p.get("state");
    assert.equal(parse(callback), "ok");
    assert.throws(() => parse(callback + "1"));
    assert.throws(() => begin(name).parse(callback));
    assert.throws(() =>
      parse(callback.replace(p.get("redirect_uri"), "https://example.com")),
    );
    assert.throws(() => parse(callback + "&error=access_denied"));
    assert.ok(!url.href.includes(verifier));
    if (n)
      assert.equal(
        p.get("session_token_code_challenge"),
        createHash("sha256").update(verifier).digest("base64url"),
      );
  });
}

test("Nintendo trades the one-time code then refreshes with the session", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).hostname, "accounts.nintendo.com");
    if (url.endsWith("/session_token")) {
      assert.equal(options.body.get("session_token_code_verifier"), "verifier");
      assert.equal(options.body.get("session_token_code"), "code");
      return Response.json({ session_token: "session" });
    }
    assert.equal(JSON.parse(options.body).session_token, "session");
    return Response.json({ access_token: "access" });
  });
  assert.deepEqual(await exchange("Nintendo", "code", "verifier"), {
    secret: "session",
    access: "access",
  });
  assert.equal(
    await localToken("Nintendo", { getPassword: () => "session" }),
    "access",
  );
});

test("PSN refresh stores the rotated credential, never the access token", async (t) => {
  let saved;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).hostname, "ca.account.sony.com");
    const form = new URLSearchParams(options.body);
    if (form.get("grant_type") === "authorization_code") {
      assert.equal(form.get("code"), "example");
      return Response.json({ access_token: "initial", refresh_token: "first" });
    }
    assert.equal(form.get("refresh_token"), "first");
    return Response.json({ access_token: "new", refresh_token: "rotated" });
  });
  const result = await exchange("PlayStation", "example");
  assert.equal(result.access, "initial");
  assert.equal(
    await localToken("PlayStation", {
      getPassword: () => result.secret,
      setPassword: (v) => {
        saved = v;
      },
    }),
    "new",
  );
  assert.equal(saved, "rotated");
});

test("missing credentials skip networking and rejected refresh preserves the keychain", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "invalid_grant" }, { status: 400 }),
  );
  const setPassword = t.mock.fn();
  assert.equal(await localToken("Nintendo", { getPassword: () => null }), null);
  assert.equal(request.mock.callCount(), 0);
  for (const name of ["PlayStation", "Nintendo"])
    await assert.rejects(
      localToken(name, { getPassword: () => "expired", setPassword }),
    );
  assert.equal(setPassword.mock.callCount(), 0);
});
