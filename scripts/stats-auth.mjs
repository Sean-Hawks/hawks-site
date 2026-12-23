import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const accounts = "https://accounts.nintendo.com/connect/1.0.0";
const client = "5c38e31cd085304b";
const redirects = {
  Nintendo: `npf${client}://auth`,
  PlayStation: "com.scee.psxandroid.scecompcall://redirect",
};
const random = () => randomBytes(32).toString("base64url");
class LoginError extends Error {}

export function begin(name) {
  const state = random();
  const verifier = random();
  const redirect = redirects[name];
  const nintendo = name === "Nintendo";
  const url = new URL(
    nintendo
      ? accounts + "/authorize"
      : "https://ca.account.sony.com/api/authz/v3/oauth/authorize",
  );
  url.search = new URLSearchParams({
    state,
    redirect_uri: redirect,
    ...(nintendo
      ? {
          client_id: client,
          response_type: "session_token_code",
          theme: "login_form",
          scope: "openid user user.mii user.email user.links[].id",
          session_token_code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
          session_token_code_challenge_method: "S256",
        }
      : {
          client_id: "09515159-7237-4370-9b40-3806e67c0891",
          response_type: "code",
          scope: "psn:mobile.v2.core psn:clientapp",
          access_type: "offline",
        }),
  }).toString();
  return {
    url,
    verifier,
    parse(value) {
      const cb = new URL(value);
      const params = nintendo
        ? new URLSearchParams(cb.hash.slice(1))
        : cb.searchParams;
      const code = params.get(nintendo ? "session_token_code" : "code");
      if (
        cb.protocol + "//" + cb.host !== redirect ||
        cb.username ||
        cb.password ||
        !["", "/"].includes(cb.pathname) ||
        params.get("state") !== state ||
        !code ||
        params.has("error")
      )
        throw new LoginError("授權回傳驗證失敗，請重新登入。");
      return code;
    },
  };
}

export function browser(url) {
  const dir = mkdtempSync(join(tmpdir(), "hawks-login-"));
  try {
    const contents = join(dir, "Hawks Stats.app", "Contents");
    const binary = join(contents, "MacOS", "StatsLogin");
    mkdirSync(join(contents, "MacOS"), { recursive: true });
    writeFileSync(
      join(contents, "Info.plist"),
      `<plist version="1.0"><dict>
      <key>CFBundleIdentifier</key><string>tw.hawks.stats.login</string>
      <key>CFBundleExecutable</key><string>StatsLogin</string>
      <key>CFBundleName</key><string>Hawks Stats</string>
      <key>CFBundlePackageType</key><string>APPL</string>
      </dict></plist>`,
    );
    const source = fileURLToPath(new URL("./StatsLogin.m", import.meta.url));
    const build = spawnSync("/usr/bin/clang", [
      "-fobjc-arc",
      "-framework",
      "AppKit",
      "-framework",
      "AuthenticationServices",
      source,
      "-o",
      binary,
    ]);
    if (build.status !== 0)
      throw new LoginError(
        "無法編譯登入視窗，請檢查 Xcode Command Line Tools。",
      );
    const result = spawnSync(binary, [], {
      input: url.href,
      encoding: "utf8",
      timeout: 600000,
    });
    if (result.status !== 0 || !result.stdout)
      throw new LoginError("登入已取消、逾時，或系統無法開啟授權視窗。");
    return result.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function nintendoToken(endpoint, body) {
  const response = await fetch(accounts + "/api/" + endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type":
        endpoint === "token"
          ? "application/json"
          : "application/x-www-form-urlencoded",
    },
    body:
      endpoint === "token" ? JSON.stringify(body) : new URLSearchParams(body),
  });
  if (!response.ok)
    throw new LoginError(
      "Nintendo 授權失敗（HTTP " + response.status + "），請重新登入。",
    );
  return response.json();
}

function required(value) {
  if (!value || typeof value !== "string")
    throw new LoginError("平台未提供有效授權，請重新登入。");
  return value;
}

export async function exchange(name, code, verifier) {
  if (name === "Nintendo") {
    const token = await nintendoToken("session_token", {
      client_id: client,
      session_token_code: code,
      session_token_code_verifier: verifier,
    });
    return renew(name, required(token.session_token));
  }
  const psn = await import("psn-api");
  const auth = await psn.exchangeAccessCodeForAuthTokens(code);
  return {
    access: required(auth.accessToken),
    secret: required(auth.refreshToken),
  };
}

export async function renew(name, secret) {
  if (name === "Nintendo") {
    const token = await nintendoToken("token", {
      client_id: client,
      session_token: secret,
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer-session-token",
    });
    return { access: required(token.access_token), secret };
  }
  const psn = await import("psn-api");
  const auth = await psn.exchangeRefreshTokenForAuthTokens(secret);
  return {
    access: required(auth.accessToken),
    secret: auth.refreshToken || secret,
  };
}

async function keychain(name) {
  const { Entry } = await import("@napi-rs/keyring");
  return new Entry("tw.hawks.stats", name);
}

export async function localToken(name, store) {
  const entry = store ?? (await keychain(name));
  const secret = entry.getPassword();
  if (!secret) return null;
  const fresh = await renew(name, secret);
  if (fresh.secret !== secret) entry.setPassword(fresh.secret);
  return fresh.access;
}

async function main(name, option) {
  if (
    !Object.hasOwn(redirects, name) ||
    ![undefined, "--status", "--logout", "--help"].includes(option)
  )
    throw new LoginError(
      "請使用 npm run auth:nintendo 或 npm run auth:playstation，可加 -- --status 或 -- --logout。",
    );
  if (option === "--help")
    return console.log(
      "登入並驗證遊戲紀錄。--status 檢查本機授權，--logout 刪除本機授權。",
    );
  if (process.platform !== "darwin" || process.env.CI)
    throw new LoginError("請在本機 macOS 終端機執行。");
  const entry = await keychain(name);
  if (option === "--status")
    return console.log(
      name,
      entry.getPassword() ? "鑰匙圈已有憑證（未驗證有效期）" : "尚未授權",
    );
  if (option === "--logout") {
    entry.deletePassword();
    return console.log(name, "已清除本機授權。既有快照及平台端授權不受影響。");
  }
  console.log(name, "使用非官方介面。請在系統瀏覽器完成登入，關閉視窗可取消。");
  const flow = begin(name);
  const code = flow.parse(browser(flow.url));
  const auth = await exchange(name, code, flow.verifier);
  const { consoleHistory } = await import("./sync-stats.mjs");
  const rows = await consoleHistory(name, auth.access);
  entry.setPassword(auth.secret);
  console.log(
    name,
    "已驗證並存入鑰匙圈，讀到 " +
      rows.length +
      " 筆。執行 npm run stats 更新快照。",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(...process.argv.slice(2)).catch((error) => {
    console.error(
      error instanceof LoginError
        ? error.message
        : "授權或遊戲紀錄驗證失敗。請檢查網路、鑰匙圈權限與平台登入狀態。",
    );
    process.exitCode = 1;
  });
