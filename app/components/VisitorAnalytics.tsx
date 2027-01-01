"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { choice, observeView, saveChoice, subscribeChoice } from "../lib/visitor-analytics";
import styles from "./VisitorAnalytics.module.css";

const settings = "hawks:analytics-settings";
const fallback = () => "disabled";

export function AnalyticsSettings() {
  const value = useSyncExternalStore(subscribeChoice, choice, fallback);
  if (value === "disabled") return null;
  return <button type="button" className={styles.settings}
    onClick={() => window.dispatchEvent(new Event(settings))}>流量隱私設定</button>;
}

export default function VisitorAnalytics() {
  const pathname = usePathname();
  const value = useSyncExternalStore(subscribeChoice, choice, fallback);
  const previous = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [failed, setFailed] = useState(false);
  const enabled = !["ask","disabled","off"].includes(value);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(settings, show);
    return () => window.removeEventListener(settings, show);
  }, []);
  useEffect(() => {
    const internal = previous.current !== null && previous.current !== pathname;
    previous.current = pathname;
    if (enabled) return observeView(value, pathname, internal);
  }, [enabled, value, pathname]);

  if (value === "disabled" || (!open && (value !== "ask" || dismissed))) return null;
  function choose(allow: boolean) {
    if (!saveChoice(allow)) { setFailed(true); return; }
    setOpen(false);
    setDismissed(false);
  }
  return (
    <aside aria-label="流量隱私設定" className={styles.notice}>
      <strong>{enabled ? "閱讀統計已開啟" : "願意分享閱讀紀錄嗎？"}</strong>
      <p>同意後，本站以隨機瀏覽器代碼記錄瀏覽時間、頁面、來源網域、裝置、推估地區、停留時間與捲動深度，供站主分析回訪與閱讀情形。明細保留 90 天，不儲存 IP。</p>
      <p>可從首頁頁尾隨時關閉。原有 Cloudflare 整體統計不受影響。</p>
      {failed && <p role="alert">無法儲存選擇，請檢查瀏覽器的網站儲存設定。</p>}
      <div>
        <button type="button" onClick={() => choose(false)}>{enabled ? "關閉並移除本機代碼" : "不同意"}</button>
        {enabled ? <button type="button" onClick={() => setOpen(false)}>維持開啟</button>
          : <button type="button" onClick={() => choose(true)}>同意</button>}
        <button type="button" aria-label="關閉設定" className={styles.close}
          onClick={() => {setOpen(false); setDismissed(true);}}>×</button>
      </div>
    </aside>
  );
}
