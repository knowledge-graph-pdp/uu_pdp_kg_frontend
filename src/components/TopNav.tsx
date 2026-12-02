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

export default function TopNav({ active }: TopNavProps) {
  return (
    <header className="topnav">
      <a className="brand" href={hrefFor("ask")}>
        <span className="brand-mark" />
        <div className="brand-text">
          <strong>PDP-Graph</strong>
          <span>UU NO. 27/2022</span>
        </div>
      </a>

      <nav className="tabs" aria-label="Navigasi utama">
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
        <a className="sync-pill" href={hrefFor("query")} title="Validasi SHACL dan query SPARQL">
          SPARQL
        </a>
        <span className="avatar" />
      </div>
    </header>
  );
}
