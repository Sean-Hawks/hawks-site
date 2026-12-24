"use client";

import { useSyncExternalStore } from "react";
import { preload } from "react-dom";
import type { JournalDay, Snapshot } from "../types/journal";

const url = "https://hawks-stats-live.sean-hawks.workers.dev/v1/journal";
const interval = 5 * 60_000;
const listeners = new Set<() => void>();
// undefined = initial request, null = temporarily unavailable
let snapshot: Snapshot | null | undefined;
let pending = false;
let checked = 0;
let expires = 0;
let timer: number;
const read = () => snapshot;
const initial = () => undefined;
const skip = () => () => {};

async function refresh() {
  if (pending || document.hidden || Date.now() - checked < 60_000) return;
  pending = true;
  try {
    const res = await fetch(url, {credentials: "omit", signal: AbortSignal.timeout(10000)});
    if (!res.ok) throw Error();
    const {days, branches, issues, updated} = await res.json();
    const until = Date.parse(updated) + 15 * 60_000;
    if (!(until > Date.now())) throw Error();
    if (![days, branches, issues].every(Array.isArray)) throw Error();
    const next = {days, branches, issues};
    if (JSON.stringify(snapshot) !== JSON.stringify(next)) snapshot = next;
    checked = Date.now();
    expires = until;
  } catch {
    if (!snapshot || Date.now() >= expires) snapshot = null;
  } finally {
    pending = false;
    listeners.forEach(notify => notify());
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    void refresh();
    timer = window.setInterval(refresh, interval);
    document.addEventListener("visibilitychange", refresh);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    }
  };
}

export function usePublishedJournal(enabled: boolean) {
  if (enabled) preload(url, { as: "fetch", crossOrigin: "anonymous" });
  return useSyncExternalStore(enabled ? subscribe : skip, enabled ? read : initial, initial);
}

export function useJournalDays(local: JournalDay[]) {
  return usePublishedJournal(!local.length)?.days ?? local;
}
