"use client";

import { usePathname } from "next/navigation";
import { createContext, useRef, useSyncExternalStore, type ReactNode } from "react";
import { guiSnapshot, subscribeAppearance, themeSnapshot, toggleTheme } from "../lib/appearance";
import { PlainReading } from "./reveal";
import Commands from "./Commands";
import Signoff from "./Signoff";
import s from "./edition.module.css";
import "./interior.css";

export const OpenCommands = createContext<null | (() => void)>(null);

export function useEditionTheme() {
  return useSyncExternalStore(subscribeAppearance, themeSnapshot, () => "light" as const);
}

export default function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const gui = useSyncExternalStore(subscribeAppearance, guiSnapshot, () => "classic");
  const theme = useEditionTheme();
  const panel = useRef<HTMLDialogElement>(null);
  if (pathname === "/" || gui === "console") return children;
  const [, section, slug] = pathname.split("/");
  const reading =
    Boolean(slug) && (section === "talk" || (section === "blog" && slug !== "tag" && slug !== "series"));
  return (
    <div id="top" className={s.edition + " interior"} data-display={theme} data-section={section}>
      <PlainReading.Provider value={reading}>
        <OpenCommands.Provider value={() => panel.current?.showModal()}>{children}</OpenCommands.Provider>
        <footer className={s.wrap + " interior-end print-hidden"}>
          <Signoff />
        </footer>
      </PlainReading.Provider>
      <Commands key={pathname} panel={panel} toggle={toggleTheme} />
    </div>
  );
}
