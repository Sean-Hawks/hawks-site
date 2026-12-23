import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { JournalDay, Snapshot } from "../types/journal";

// Share concurrent page loads while navigating between Now and a related item.
const empty: Snapshot = { days: [], branches: [], issues: [] };
let preview: {until:number; result: Promise<Snapshot>} | undefined;

// Only the loopback development server opts in. Production and static exports
// never connect to the journal, even when the local variable has been set.
export async function loadJournalPreview(): Promise<JournalDay[]> {
  const {days} = await loadPersonalPreview();
  return days.filter(d=>d.groups.length).map(({date,groups})=>({date,groups}));
}

export async function loadPersonalPreview(): Promise<Snapshot> {
  const host = process.env.CLD_PREVIEW_SSH_HOST;
  if (process.env.NODE_ENV !== "development" || process.env.CLD_PERSONAL_LOCAL !== "1" || !host || !/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(host)) return empty;
  if (!preview || Date.now() >= preview.until) {
    preview = {until: Date.now() + 12000, result: readSummary(host)};
  }
  return preview.result;
}

async function readSummary(host: string): Promise<Snapshot> {
  try {
    const allowed = JSON.parse(process.env.CLD_PREVIEW_LABELS || "[]");
    const script = await readFile(path.join(process.cwd(), "scripts", "journal-summary.mjs"), "utf8");
    const result = await new Promise<string>((resolve, reject) => {
      const child = execFile("ssh", [
        "-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=4", "-o", "StrictHostKeyChecking=yes",
        host, "cd ~/apps/hawks-calendar/current && exec ~/apps/hawks-calendar/runtime/node-v24.24.0-linux-x64/bin/node --env-file=$HOME/apps/hawks-calendar/calendar.env --input-type=module -",
      ], { timeout: 10000, maxBuffer: 65536 }, (error, out) => error ? reject(error) : resolve(out));
      child.stdin?.on("error", reject);
      child.stdin?.end("process.argv[2] = " + JSON.stringify(JSON.stringify(allowed)) + ";\n" + script);
    });
    return JSON.parse(result);
  } catch {
    preview = undefined;
    console.warn("手帳摘要暫時無法讀取，已略過。");
    return empty;
  }
}
