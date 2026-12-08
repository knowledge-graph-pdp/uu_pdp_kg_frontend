import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { hrefFor } from "../router";
import type { TabId } from "../types";

interface TopNavProps {
  active: TabId;
}

const TABS: { id: TabId; label: string }[] = [
  { id: "ask", label: "Ask" },
  { id: "search", label: "Search" },
  { id: "explore", label: "Explore" },
  { id: "query", label: "Query" },
];

type SyncStatus = "checking" | "online" | "offline";

const SYNC_TEXT: Record<SyncStatus, string> = {
  checking: "Memeriksa…",
  online: "Tersambung",
  offline: "Offline",
};

async function checkBackend(): Promise<SyncStatus> {
  try {
    const response = await fetch("/api/v1/health", { signal: AbortSignal.timeout(5000), cache: "no-store" });
    const body = (await response.json()) as { status?: string };
    return response.ok && body.status === "ok" ? "online" : "offline";
  } catch {
    return "offline";
  }
}

export default function TopNav({ active }: TopNavProps) {
  const [sync, setSync] = useState<SyncStatus>("checking");
  const tabsRef = useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // A pill that slides under the active tab.
  useLayoutEffect(() => {
    const measure = () => {
      const activeTab = tabsRef.current?.querySelector<HTMLElement>(".tab-active");
      if (activeTab) {
        setIndicator({ left: activeTab.offsetLeft, width: activeTab.offsetWidth });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  async function refresh() {
    setSync("checking");
    setSync(await checkBackend());
  }

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <header className="topnav">
      <a className="brand" href={hrefFor("ask")}>
        <span className="brand-mark" />
        <div className="brand-text">
          <strong>PDP-Graph</strong>
          <span>UU NO. 27/2022</span>
        </div>
      </a>

      <nav ref={tabsRef} className={indicator ? "tabs tabs-sliding" : "tabs"} aria-label="Navigasi utama">
        {indicator && (
          <span
            className="tab-indicator"
            aria-hidden="true"
            style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }}
          />
        )}
        {TABS.map((tab) => (
          <a
            key={tab.id}
            href={hrefFor(tab.id)}
            className={tab.id === active ? "tab tab-active" : "tab"}
            aria-current={tab.id === active ? "page" : undefined}
          >
            {tab.label}
          </a>
        ))}
      </nav>

      <div className="nav-right">
        <button
          type="button"
          className={`sync-pill sync-${sync}`}
          disabled={sync === "checking"}
          title="Periksa koneksi ke server graf"
          aria-live="polite"
          onClick={() => void refresh()}
        >
          <i aria-hidden="true" />
          {SYNC_TEXT[sync]}
        </button>
      </div>
    </header>
  );
}
