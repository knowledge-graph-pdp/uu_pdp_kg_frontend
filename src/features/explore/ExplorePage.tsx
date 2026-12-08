import { useEffect, useRef, useState } from "react";

import { ExploreError, fetchEntity, fetchGraph, isAbort, searchEntities } from "../../api/explore";
import { SearchIcon } from "../../components/icons";
import { navigate, replaceRoute } from "../../router";
import type { ExploreEntity, ExploreEntityDetail, ExploreGraph, TabId } from "../../types";
import EntityPanel from "./EntityPanel";
import ExploreWelcome from "./ExploreWelcome";
import GraphCanvas from "./GraphCanvas";
import type { GraphFilter } from "./GraphCanvas";

// Direct relations plus one step through meaningful links; the backend stops at hub nodes.
const GRAPH_DEPTH = 2;
const MAX_TRAIL = 6;

type ErrorContext = "search" | "selection";
/** reset: new starting point · extend: followed a link · jump: went back along the trail. */
type TrailMode = "reset" | "extend" | "jump";

interface TrailItem {
  id: string;
  label: string;
}

interface ExplorePageProps {
  initialEntityId: string | null;
  onNavigate: (tab: TabId, param?: string | null) => void;
}

function toEntityId(identifier: string): string {
  if (!identifier.includes("://")) {
    return identifier;
  }
  return identifier.split(/[/#]/).pop() ?? identifier;
}

const FILTERS: Array<{ id: GraphFilter; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "Kewajiban", label: "Kewajiban" },
  { id: "Sanksi", label: "Sanksi" },
  { id: "Hak", label: "Hak" },
  { id: "Larangan", label: "Larangan" },
];

export default function ExplorePage({ initialEntityId, onNavigate }: ExplorePageProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExploreEntity[]>([]);
  // Start in the loading state when the address names an entity, so the welcome screen never flashes.
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialEntityId === null ? null : toEntityId(initialEntityId),
  );
  const [detail, setDetail] = useState<ExploreEntityDetail | null>(null);
  const [graph, setGraph] = useState<ExploreGraph | null>(null);
  const [filter, setFilter] = useState<GraphFilter>("all");
  const [trail, setTrail] = useState<TrailItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingSelection, setLoadingSelection] = useState(initialEntityId !== null);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [error, setError] = useState<ExploreError | null>(null);
  const [errorContext, setErrorContext] = useState<ErrorContext>("selection");
  const searchController = useRef<AbortController | null>(null);
  const selectedRef = useRef<string | null>(null);
  const selectionController = useRef<AbortController | null>(null);

  // Load whatever the address names: on mount, and when the hash changes to another entity.
  // No entity in the address means the welcome screen.
  useEffect(() => {
    if (initialEntityId === null) {
      showWelcome();
      return;
    }
    const id = toEntityId(initialEntityId);
    if (id !== selectedRef.current) {
      void loadEntity(id, "reset");
    }
  }, [initialEntityId]);

  function showWelcome() {
    selectionController.current?.abort();
    selectedRef.current = null;
    setSelectedId(null);
    setDetail(null);
    setGraph(null);
    setTrail([]);
    setError(null);
    setLoadingSelection(false);
  }

  useEffect(() => {
    return () => {
      searchController.current?.abort();
      selectionController.current?.abort();
      // An aborted load must run again if this instance is mounted again (React StrictMode).
      selectedRef.current = null;
    };
  }, []);

  async function loadEntity(entityId: string, mode: TrailMode) {
    const id = toEntityId(entityId);
    selectedRef.current = id;
    // Keep the address bar shareable; the route prop then matches and no reload follows.
    replaceRoute("explore", id);
    selectionController.current?.abort();
    const controller = new AbortController();
    selectionController.current = controller;
    setSelectedId(id);
    setLoadingSelection(true);
    setPanelOpen(true);
    setError(null);

    try {
      const [entityData, graphData] = await Promise.all([
        fetchEntity(id, controller.signal),
        fetchGraph(id, GRAPH_DEPTH, controller.signal),
      ]);
      setDetail(entityData);
      setGraph(graphData);
      const item = { id, label: entityData.entity.label };
      setTrail((current) => {
        if (mode === "reset") return [item];
        const existing = current.findIndex((entry) => entry.id === id);
        if (existing !== -1) return current.slice(0, existing + 1);
        return [...current, item].slice(-MAX_TRAIL);
      });
    } catch (requestError) {
      if (isAbort(requestError)) {
        return;
      }
      setDetail(null);
      setGraph(null);
      if (requestError instanceof ExploreError) {
        setError(requestError);
      } else {
        setError(
          new ExploreError(
            "server",
            "Gagal memuat graf",
            requestError instanceof Error ? requestError.message : String(requestError),
          ),
        );
      }
      setErrorContext("selection");
    } finally {
      if (selectionController.current === controller) {
        setLoadingSelection(false);
      }
    }
  }

  async function runSearch(raw: string) {
    const text = raw.trim();
    if (text.length < 2) {
      return;
    }

    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setSearching(true);
    setHasSearched(true);
    setSearchOpen(true);
    setError(null);

    try {
      const payload = await searchEntities(text, controller.signal);
      setResults(payload.results);
      if (payload.results.length === 1) {
        setSearchOpen(false);
        openFromSearch(payload.results[0].id);
      } else if (payload.results.length === 0 && selectedRef.current === null) {
        setSearchOpen(true);
      }
    } catch (requestError) {
      if (isAbort(requestError)) {
        return;
      }
      setResults([]);
      if (requestError instanceof ExploreError) {
        setError(requestError);
      } else {
        setError(
          new ExploreError(
            "server",
            "Pencarian tidak dapat diselesaikan",
            requestError instanceof Error ? requestError.message : String(requestError),
          ),
        );
      }
      setErrorContext("search");
    } finally {
      if (searchController.current === controller) {
        setSearching(false);
      }
    }
  }

  /** A new starting point (search result or topic): goes into browser history so Back returns here. */
  function openFromSearch(entityId: string) {
    setSearchOpen(false);
    navigate("explore", toEntityId(entityId));
  }

  function selectEntity(entityId: string) {
    const id = toEntityId(entityId);
    setSearchOpen(false);
    if (id === selectedId && detail !== null) {
      setPanelOpen(true);
      return;
    }
    void loadEntity(id, "extend");
  }

  function retryRequest() {
    if (errorContext === "selection" && selectedId !== null) {
      void loadEntity(selectedId, "reset");
      return;
    }
    void runSearch(query);
  }

  const welcome = selectedId === null && !loadingSelection && error === null;
  const showPanel = panelOpen && !welcome;
  const current = trail[trail.length - 1];

  return (
    <main
      className={[
        "explore-page",
        showPanel ? "" : "explore-page-wide",
        welcome ? "explore-page-welcome" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <section className="explore-canvas-area" aria-label="Kanvas graf UU PDP">
        {welcome && (
          <ExploreWelcome
            query={query}
            searching={searching}
            hasSearched={hasSearched}
            results={results}
            onQueryChange={setQuery}
            onSearch={() => void runSearch(query)}
            onOpen={openFromSearch}
          />
        )}

        {!welcome && (
          <div className="explore-toolbar">
            <form
              className="explore-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                void runSearch(query);
              }}
            >
              <button
                type="submit"
                className="explore-search-submit"
                aria-label="Cari pasal"
                disabled={searching || query.trim().length < 2}
              >
                <SearchIcon />
              </button>
              <input
                type="search"
                value={query}
                maxLength={120}
                placeholder="Cari pasal lain..."
                aria-label="Cari pasal atau entitas"
                aria-expanded={searchOpen}
                onFocus={() => {
                  if (hasSearched) {
                    setSearchOpen(true);
                  }
                }}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(false);
                }}
              />
            </form>

            <div className="explore-filters" role="group" aria-label="Filter norma">
              <span className="explore-filters-label">Sorot:</span>
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={filter === item.id ? "explore-filter-active" : undefined}
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {!welcome && current !== undefined && !loadingSelection && graph !== null && (
          <nav className="explore-focus" aria-label="Jejak penelusuran">
            <a className="explore-focus-home" href="#/explore" title="Kembali ke daftar topik">
              ← Topik
            </a>
            <span className="explore-focus-label">Sedang dilihat:</span>
            <ol>
              {trail.map((item, index) =>
                index === trail.length - 1 ? (
                  <li key={item.id} aria-current="page">
                    <strong>{item.label}</strong>
                    {detail !== null && <span className="explore-focus-type">{detail.entity.type_label}</span>}
                  </li>
                ) : (
                  <li key={item.id}>
                    <button type="button" onClick={() => void loadEntity(item.id, "jump")}>
                      {item.label}
                    </button>
                  </li>
                ),
              )}
            </ol>
          </nav>
        )}

        {searchOpen && !welcome && (
          <section className="explore-search-results" aria-label="Hasil pencarian">
            <header>
              <span>Hasil pencarian</span>
              <strong aria-live="polite">{results.length}</strong>
            </header>
            {searching && <p>Mencari entitas...</p>}
            {!searching && results.length === 0 && <p>Tidak ada entitas yang cocok.</p>}
            {!searching && results.length > 0 && (
              <ul>
                {results.map((entity) => (
                  <li key={entity.id}>
                    <button type="button" onClick={() => openFromSearch(entity.id)}>
                      <span>{entity.type_label}</span>
                      <strong>{entity.label}</strong>
                      {entity.summary !== null && <small>{entity.summary}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {graph !== null && !loadingSelection && (
          <GraphCanvas graph={graph} activeFilter={filter} onSelect={selectEntity} />
        )}

        {loadingSelection && (
          <div className="explore-graph-loading" aria-live="polite">
            <p>Memuat pasal dan hubungannya...</p>
            <div className="explore-loading-network" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        {!welcome && graph === null && !loadingSelection && error === null && (
          <div className="explore-graph-empty">
            <span className="explore-state-icon">
              <SearchIcon />
            </span>
            <h1>Pasal tidak ditemukan di graf</h1>
            <p>Periksa nomor pasal atau kembali ke daftar topik.</p>
            <button type="button" className="btn-primary" onClick={() => navigate("explore")}>
              Kembali ke topik
            </button>
          </div>
        )}

        {error !== null && !loadingSelection && (
          <div className="explore-graph-error" role="alert">
            <span className="explore-state-icon">!</span>
            <h1>{error.message}</h1>
            <p>{error.detail}</p>
            <div className="explore-error-actions">
              <button type="button" className="btn-primary" onClick={retryRequest}>
                Coba lagi
              </button>
              <button type="button" className="btn-secondary" onClick={() => navigate("explore")}>
                Kembali ke topik
              </button>
            </div>
          </div>
        )}
      </section>

      {showPanel && (
        <EntityPanel
          key={detail?.entity.id ?? "empty"}
          detail={detail}
          loading={loadingSelection}
          onClose={() => setPanelOpen(false)}
          onNavigate={onNavigate}
          onSelect={selectEntity}
        />
      )}
    </main>
  );
}
