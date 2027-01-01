import { AnalyticsSettings } from "../components/VisitorAnalytics";
import Link from "next/link";
import Image from "next/image";
import { ArrowUp } from "lucide-react";
import InkTitle from "./InkTitle";
import Develop from "./Develop";
import s from "./edition.module.css";

export default function Signoff({ home = false }: { home?: boolean }) {
  return (
    <>
      <div className={s.signoff}>
        <div className={s.avatar}>
          <Image src="/avatar.jpg" width={110} height={110} alt="Hawks 的鯊魚玩偶" />
          <Develop />
        </div>
        <a href="mailto:me@hawks.tw">
          <InkTitle>Say hello.</InkTitle>
        </a>
        <a href="#top" className={s.circle} aria-label="回到頂端">
          <ArrowUp />
        </a>
      </div>
      <div className={s.end}>
        <span>© {new Date().getFullYear()} HAWKS.TW</span>
        <a href="https://github.com/Sean-Hawks">GitHub ↗</a>
        <AnalyticsSettings />
        <Link href="/subscribe/">RSS ↗</Link>
        <Link href="/blogroll/">部落卷 ↗</Link>
        {home ? <Link href="/?edition=classic">經典版 ↗</Link> : <Link href="/">回首頁 ↗</Link>}
      </div>
    </>
  );
}
