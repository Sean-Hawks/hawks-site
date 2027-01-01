const key = "hawks.reading-analytics.v1";
const endpoint = "https://hawks-analytics.sean-hawks.workers.dev/collect";
const lifetime = 90 * 86400000;
const change = "hawks:analytics-choice";

export function subscribeChoice(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(change, listener);
  window.addEventListener("pageshow", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(change, listener);
    window.removeEventListener("pageshow", listener);
  };
}

export function choice() {
  if (location.origin !== "https://hawks.tw" || !window.crypto?.randomUUID) return "disabled";
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl ||
      navigator.doNotTrack === "1") return "disabled";
  try {
    const raw = localStorage.getItem(key);
    if (raw === "off") return raw;
    const saved = JSON.parse(raw || "null");
    if (saved?.expires > Date.now() && typeof saved.id === "string") return saved.id;
    return "ask";
  } catch { return "disabled"; }
}

export function saveChoice(allow: boolean) {
  try {
    localStorage.setItem(key, allow ? JSON.stringify({
      id: crypto.randomUUID(), expires: Date.now() + lifetime,
    }) : "off");
    window.dispatchEvent(new Event(change));
    return true;
  } catch { return false; }
}

function referringHost() {
  try {
    const url = new URL(document.referrer);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") &&
      !/^[\d.]+$/.test(url.hostname) ? url.hostname : "";
  } catch { return ""; }
}

// One page ID per path change. Send cumulative values so unloads may safely retry.
export function observeView(id: string, path: string, internal: boolean) {
  const event = crypto.randomUUID();
  const source = internal ? "hawks.tw" : referringHost();
  let visibleSince = document.hidden ? null : performance.now();
  let elapsed = 0, depth = 0, sent = "";
  const measure = () => {
    if (visibleSince === null) return;
    const height = document.documentElement.scrollHeight;
    if (height) depth = Math.max(depth, Math.min(100, Math.round(100 * (scrollY + innerHeight) / height)));
  };
  const send = () => {
    if (choice() !== id) return;
    const ms = elapsed + (visibleSince === null ? 0 : performance.now() - visibleSince);
    const seconds = Math.min(86400, Math.floor(ms / 1000));
    const progress = seconds + "/" + depth;
    if (sent === progress) return;
    sent = progress;
    void fetch(endpoint, {
      method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
      redirect: "error", body: JSON.stringify({consent:true, id, event, path, source, seconds, depth}),
    }).catch(() => { sent = ""; });
  };
  const pause = () => {
    if (visibleSince === null) return;
    elapsed += performance.now() - visibleSince;
    visibleSince = null;
    send();
  };
  const resume = () => {
    if (document.hidden) return pause();
    if (visibleSince === null) visibleSince = performance.now();
    measure();
    if (!sent) send();
  };
  resume();
  const timer = window.setInterval(() => {
    if (choice() !== id) {
      window.dispatchEvent(new Event(change));
      return;
    }
    if (!document.hidden) { measure(); send(); }
  }, 30000);
  window.addEventListener("scroll", measure, {passive:true});
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", resume);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("scroll", measure);
    window.removeEventListener("pagehide", pause);
    window.removeEventListener("pageshow", resume);
    document.removeEventListener("visibilitychange", resume);
    pause();
  };
}
