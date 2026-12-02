import { useEffect, useState } from "react";

import type { TabId } from "./types";

export interface Route {
  tab: TabId;
  // Explore: id ketentuan. Search: kata kunci awal.
  param: string | null;
}

const TABS: TabId[] = ["ask", "search", "explore", "query"];

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [head, ...rest] = clean.split("/");
  const tab = TABS.find((item) => item === head) ?? "ask";
  const raw = rest.join("/");
  return { tab, param: raw ? decodeURIComponent(raw) : null };
}

export function hrefFor(tab: TabId, param?: string | null): string {
  return param ? `#/${tab}/${encodeURIComponent(param)}` : `#/${tab}`;
}

export function navigate(tab: TabId, param?: string | null): void {
  const next = hrefFor(tab, param);
  if (window.location.hash !== next) {
    window.location.hash = next;
  }
}

/** Ubah label rujukan seperti "Pasal 46 ayat (1)" atau "Sanksi: Pasal 68" menjadi id graf. */
export function provisionIdFromLabel(label: string): string | null {
  const match = /pasal\s+(\d+)(?:\s+ayat\s*\((\d+)\))?(?:\s+huruf\s+([a-z]))?/i.exec(label);
  if (match === null) {
    return null;
  }
  let id = `Pasal_${match[1]}`;
  if (match[2]) id += `_ayat_${match[2]}`;
  if (match[3]) id += `_huruf_${match[3].toLowerCase()}`;
  return id;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
