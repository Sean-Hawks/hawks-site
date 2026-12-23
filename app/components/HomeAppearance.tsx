"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useQueryParams } from "../lib/use-query-params";
import Header from "./Header";
import { guiSnapshot, subscribeAppearance } from "../lib/appearance";

export default function HomeAppearance({
  gallery,
  classic,
  console: consoleHome,
}: {
  gallery?: ReactNode;
  classic: ReactNode;
  console: ReactNode;
}) {
  const gui = useSyncExternalStore(subscribeAppearance, guiSnapshot, () => "classic");
  const [params] = useQueryParams();
  if (gallery && gui==="classic" && params.get("edition")!=="classic" && params.get("view")!=="photos") return gallery;
  return (
    <>
      <Header />
      <div className="home-appearance" data-rendered-gui={gui}>
        {gui === "console" ? consoleHome : classic}
      </div>
    </>
  );
}
