import TopNav from "./components/TopNav";
import AskPage from "./features/ask/AskPage";
import ExplorePage from "./features/explore/ExplorePage";
import QueryPage from "./features/query/QueryPage";
import SearchPage from "./features/search/SearchPage";
import { useRoute } from "./router";

export default function App() {
  const route = useRoute();

  return (
    <div className="shell">
      <TopNav active={route.tab} />
      {route.tab === "ask" && <AskPage initialQuestion={route.param} />}
      {route.tab === "search" && <SearchPage key={route.param ?? ""} initialQuery={route.param} />}
      {route.tab === "explore" && <ExplorePage provisionId={route.param} />}
      {route.tab === "query" && <QueryPage initialQuery={route.param} />}
    </div>
  );
}
