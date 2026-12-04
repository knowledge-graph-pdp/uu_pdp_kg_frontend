import { lazy, Suspense } from "react";

import TopNav from "./components/TopNav";
import AskPage from "./features/ask/AskPage";
import SearchPage from "./features/search/SearchPage";
import { navigate, useRoute } from "./router";

const ExplorePage = lazy(() => import("./features/explore/ExplorePage"));

export default function App() {
  const route = useRoute();

  return (
    <div className="shell">
      <TopNav active={route.tab} />
      {route.tab === "ask" && <AskPage />}
      {route.tab === "search" && <SearchPage key={route.param ?? ""} initialQuery={route.param} />}
      {route.tab === "explore" && (
        <Suspense
          fallback={
            <main className="feature-loading" aria-live="polite">
              <span />
              <p>Memuat Entity View...</p>
            </main>
          }
        >
          <ExplorePage
            key={route.param ?? ""}
            initialEntityId={route.param}
            onNavigate={navigate}
          />
        </Suspense>
      )}
      {route.tab === "query" && (
        <main className="placeholder-page">
          <h1>Query</h1>
          <p>Halaman ini belum tersedia.</p>
        </main>
      )}
    </div>
  );
}
