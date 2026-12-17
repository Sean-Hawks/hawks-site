import type { Post } from "../types";
import styles from "./BannerCover.module.css";

type BannerCaption = NonNullable<Post["bannerCaption"]>;

/** 疊在 banner 圖上的美編文字層；父層需為 position: relative。 */
export default function BannerCover({ caption, compact = false }: { caption: BannerCaption; compact?: boolean }) {
  return (
    <div className={compact ? `${styles.cover} ${styles.compact}` : styles.cover} aria-hidden="true">
      <span className={styles.edition}>{caption.edition}</span>
      <svg className={styles.flight} viewBox="0 0 210 100" fill="none">
        <path d="M2 77C44 82 93 46 67 43C46 41 59 89 106 72Q132 63 156 35"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeDasharray="5 6" />
        <path d="M137 21 206 3 166 52 160 33Z" fill="currentColor" />
        <path d="M160 33 206 3 155 29 151 44Z" fill="#be7929" />
        <path d="M151 44 160 33 162 39Z" fill="#ffe8ad" />
      </svg>
      <span className={styles.title}>{caption.title}</span>
      <span className={styles.subtitle}>{caption.subtitle}</span>
      <span className={styles.signature}>HAWKS<span>.TW</span></span>
    </div>
  );
}
