import Develop from "../impressions/Develop";
/* eslint-disable @next/next/no-img-element */
import fs from "node:fs";
import path from "node:path";
import { ArrowUpRight, ChevronDown, Download } from "lucide-react";
import portfolios from "../../content/portfolios-116.json";

const root = "/files/special-admissions/116";
type DocumentItem = { file: string; title: string; pages: number; specialty?: number };
type Portfolio = { name: string; files: DocumentItem[] };

function DocumentRow({ school, item }: { school: string; item: DocumentItem }) {
  const href = `${root}/${item.file}`;
  const bytes = fs.statSync(path.join(process.cwd(), "public", href)).size;
  const size = bytes < 1e6 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
  const label = item.specialty ? `${String(item.specialty).padStart(2, "0")} ${item.title}` : item.title;
  const name = `${school}－${label}`;

  return (
    <div className="flex items-center gap-2 border-t border-[rgb(var(--line)/0.12)]">
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`閱讀${name}（另開分頁）`}
        className="min-w-0 flex-1 py-3 text-sm font-semibold text-[rgb(var(--accent))] hover:underline">
        {label} <ArrowUpRight className="inline" size={14} aria-hidden="true" />
        <span className="mt-1 block text-xs font-normal tabular-nums text-[rgb(var(--muted))]">
          PDF · {item.pages} 頁 · {size}
        </span>
      </a>
      <a href={href} download={`${name}.pdf`} aria-label={`下載${name}`}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm text-[rgb(var(--muted))] hover:text-[rgb(var(--accent))]">
        <Download size={15} aria-hidden="true" /> 下載
      </a>
    </div>
  );
}

function Documents({ name, files }: Portfolio) {
  const specialties = files.filter((item) => item.specialty);
  return files.map((item) => {
    if (!item.specialty) return <DocumentRow key={item.file} school={name} item={item} />;
    if (item !== specialties[0]) return null;
    return (
      <details key="specialties" className="group border-t border-[rgb(var(--line)/0.12)]">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-[rgb(var(--accent))]">
          專長附件（{specialties.length} 份）
          <ChevronDown size={17} className="group-open:rotate-180" aria-hidden="true" />
        </summary>
        {specialties.map((file) => <DocumentRow key={file.file} school={name} item={file} />)}
      </details>
    );
  });
}

export default function AdmissionPortfolios({ groups }: { groups: string }) {
  if (groups === "all") {
    return (
      <div className="my-5 divide-y divide-[rgb(var(--line)/0.14)] border-y border-[rgb(var(--line)/0.14)]">
        {Object.entries(portfolios).map(([id, group]) => (
          <details key={id} className="group/school">
            <summary className="flex min-h-14 cursor-pointer items-center gap-3 py-2 text-[rgb(var(--text))] hover:text-[rgb(var(--accent))]">
              <span className="flex-1 text-sm font-semibold sm:text-base">{group.name}</span>
              <span className="text-sm text-[rgb(var(--muted))]">{group.files.length} 份</span>
              <ChevronDown size={17} aria-hidden="true" className="group-open/school:rotate-180" />
            </summary>
            <div className="px-3 bg-[rgb(var(--panel2)/0.32)]"><Documents {...group} /></div>
          </details>
        ))}
      </div>
    );
  }

  const ids = groups.split(",");
  return (
    <div className={ids.length > 1 ? "my-6 grid items-start gap-5 sm:grid-cols-2" : "my-6"}>
      {ids.map((id) => {
        if (!Object.hasOwn(portfolios, id)) throw new Error(`Unknown portfolio: ${id}`);
        const group = portfolios[id as keyof typeof portfolios];
        const first = group.files[0];
        return (
          <div key={id} className={ids.length === 1 ? "pdf-card pdf-card-single" : "pdf-card"}>
            <a className="pdf-cover" href={`${root}/${first.file}`} target="_blank" rel="noopener noreferrer"
              aria-label={`預覽${group.name}－${first.title}（另開分頁）`}>
              <img src={`${root}/${id}.webp`} alt="" width={566} height={800} loading="lazy" decoding="async" />
              <Develop />
            </a>
            <div className="min-w-0 flex-1 px-5 pt-4 pb-1">
              <div className="mb-3 font-serif text-lg font-bold leading-7">{group.name}</div>
              <Documents {...group} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
