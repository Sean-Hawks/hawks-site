// Run on the CLD host. Keep CLD credentials in the read-only child process.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

try {
  const labels = readFileSync(new URL("../../labels.json", import.meta.url), "utf8");
  const source = readFileSync(new URL("../journal-summary.mjs", import.meta.url), "utf8");
  const base = homedir() + "/apps/hawks-calendar";
  const body = execFileSync(process.execPath,
    ["--env-file=" + base + "/calendar.env", "--input-type=module", "-"], {
      cwd: base + "/current", env: { HOME: homedir(), TZ: "Asia/Taipei" },
      input: 'process.argv[2]=' + JSON.stringify(labels) + ';process.argv[3]="public";\n' + source,
      encoding: "utf8", timeout: 15000, maxBuffer: 32768, stdio: "pipe",
    });
  const {days, issues} = JSON.parse(body);
  if (issues.length) throw Error();
  const token = readFileSync(process.env.STATS_PUBLISH_FILE, "utf8").trim();
  const result = await fetch("https://hawks-stats-live.sean-hawks.workers.dev/v1/journal", {
    method: "PUT", body, redirect: "error", signal: AbortSignal.timeout(15000),
    headers: {"Content-Type": "application/json", Authorization: "Bearer " + token},
  });
  if (!result.ok) {
    console.error("Journal upload returned HTTP", result.status);
    throw Error();
  }
  console.log("Published journal days:", days.length);
} catch {
  // Child process errors may include private data.
  console.error("Journal sync failed");
  process.exitCode = 1;
}
