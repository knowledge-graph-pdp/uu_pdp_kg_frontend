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

  return (
    <div className="shell">
      <TopNav active={tab} onChange={setTab} />
      {tab === "ask" && <AskPage onNavigate={setTab} />}
      {tab === "explore" && (
        <Suspense
          fallback={
            <main className="feature-loading" aria-live="polite">
              <span />
              <p>Memuat Entity View...</p>
            </main>
          }
        >
          <ExplorePage onNavigate={setTab} />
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
