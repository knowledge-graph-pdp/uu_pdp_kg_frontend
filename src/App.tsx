import TopNav from "./components/TopNav";
import AskPage from "./features/ask/AskPage";
import SearchPage from "./features/search/SearchPage";
import { useRoute } from "./router";

const PLACEHOLDER_TITLES = {
  explore: "Explore",
  query: "Query",
} as const;

export default function App() {
  const route = useRoute();

  return (
    <div className="shell">
      <TopNav active={route.tab} />
      {route.tab === "ask" && <AskPage />}
      {route.tab === "search" && <SearchPage key={route.param ?? ""} initialQuery={route.param} />}
      {(route.tab === "explore" || route.tab === "query") && (
        <main className="placeholder-page">
          <h1>{PLACEHOLDER_TITLES[route.tab]}</h1>
          <p>Halaman ini belum tersedia.</p>
        </main>
      )}
    </div>
  );
}
