import { lazy, Suspense, useState } from "react";

import TopNav from "./components/TopNav";
import AskPage from "./features/ask/AskPage";
import type { TabId } from "./types";

const ExplorePage = lazy(() => import("./features/explore/ExplorePage"));

const TAB_TITLES: Record<Exclude<TabId, "ask" | "explore">, string> = {
  search: "Search",
  query: "Query",
};

export default function App() {
  const [tab, setTab] = useState<TabId>("ask");
  const [exploreEntityId, setExploreEntityId] = useState<string | null>(null);

  function changeTab(nextTab: TabId) {
    if (nextTab === "explore") {
      setExploreEntityId(null);
    }
    setTab(nextTab);
  }

  function openExplore(entityId: string | null) {
    setExploreEntityId(entityId);
    setTab("explore");
  }

  return (
    <div className="shell">
      <TopNav active={tab} onChange={changeTab} />
      {tab === "ask" && <AskPage onNavigate={setTab} onOpenExplore={openExplore} />}
      {tab === "explore" && (
        <Suspense
          fallback={
            <main className="feature-loading" aria-live="polite">
              <span />
              <p>Memuat Entity View...</p>
            </main>
          }
        >
          <ExplorePage initialEntityId={exploreEntityId} onNavigate={setTab} />
        </Suspense>
      )}
      {tab !== "ask" && tab !== "explore" && (
        <main className="placeholder-page">
          <h1>{TAB_TITLES[tab]}</h1>
          <p>Halaman ini belum tersedia.</p>
        </main>
      )}
    </div>
  );
}
