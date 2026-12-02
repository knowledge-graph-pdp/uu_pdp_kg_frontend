import { useEffect, useRef, useState } from "react";

import { ExploreError, fetchEntity, fetchGraph, isAbort, searchEntities } from "../../api/explore";
import { SearchIcon } from "../../components/icons";
import type { ExploreEntity, ExploreEntityDetail, ExploreGraph, TabId } from "../../types";
import EntityPanel from "./EntityPanel";
import GraphCanvas from "./GraphCanvas";
import type { GraphFilter } from "./GraphCanvas";

const DEFAULT_ENTITY = "Pasal_35";
const GRAPH_DEPTH = 3;

type ErrorContext = "search" | "selection";

interface ExplorePageProps {
  initialEntityId: string | null;
  onNavigate: (tab: TabId) => void;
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
];

export default function ExplorePage({ initialEntityId, onNavigate }: ExplorePageProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExploreEntity[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExploreEntityDetail | null>(null);
  const [graph, setGraph] = useState<ExploreGraph | null>(null);
  const [filter, setFilter] = useState<GraphFilter>("all");
  const [searching, setSearching] = useState(false);
  const [loadingSelection, setLoadingSelection] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [error, setError] = useState<ExploreError | null>(null);
  const [errorContext, setErrorContext] = useState<ErrorContext>("selection");
  const searchController = useRef<AbortController | null>(null);
  const selectionController = useRef<AbortController | null>(null);

  useEffect(() => {
    void loadEntity(initialEntityId ?? DEFAULT_ENTITY);

    return () => {
      searchController.current?.abort();
      selectionController.current?.abort();
    };
  }, []);

  async function loadEntity(entityId: string) {
    const id = toEntityId(entityId);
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
        await loadEntity(payload.results[0].id);
      } else if (payload.results.length === 0) {
        selectionController.current?.abort();
        setSelectedId(null);
        setDetail(null);
        setGraph(null);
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

  function selectEntity(entityId: string) {
    const id = toEntityId(entityId);
    setSearchOpen(false);
    if (id === selectedId && detail !== null) {
      setPanelOpen(true);
      return;
    }
    void loadEntity(id);
  }

  function retryRequest() {
    if (errorContext === "selection" && selectedId !== null) {
      void loadEntity(selectedId);
      return;
    }
    void runSearch(query);
  }

  return (
    <main className={panelOpen ? "explore-page" : "explore-page explore-page-wide"}>
      <section className="explore-canvas-area" aria-label="Kanvas graf UU PDP">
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
              placeholder="Cari pasal..."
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

          <div className="explore-filters" aria-label="Filter norma">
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

        {searchOpen && (
          <section className="explore-search-results" aria-label="Hasil pencarian">
            <header>
              <span>Hasil pencarian</span>
              <strong aria-live="polite">{results.length}</strong>
            </header>
            {searching && <p>Mencari entitas...</p>}
            {!searching && results.length === 0 && (
              <p>Tidak ada entitas yang cocok.</p>
            )}
            {!searching && results.length > 0 && (
              <ul>
                {results.map((entity) => (
                  <li key={entity.id}>
                    <button type="button" onClick={() => selectEntity(entity.id)}>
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
          <GraphCanvas
            graph={graph}
            activeFilter={filter}
            onSelect={selectEntity}
          />
        )}

        {loadingSelection && (
          <div className="explore-graph-loading" aria-live="polite">
            <p>Memuat pasal dan relasinya...</p>
            <div className="explore-loading-network" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        {graph === null && !loadingSelection && error === null && (
          <div className="explore-graph-empty">
            <span className="explore-state-icon">
              <SearchIcon />
            </span>
            <h1>Pasal tidak ditemukan di graf</h1>
            <p>Periksa nomor pasal atau tampilkan kembali graf awal.</p>
            <button type="button" className="btn-primary" onClick={() => void loadEntity(DEFAULT_ENTITY)}>
              Tampilkan graf awal
            </button>
          </div>
        )}

        {error !== null && !loadingSelection && (
          <div className="explore-graph-error" role="alert">
            <span className="explore-state-icon">!</span>
            <h1>{error.message}</h1>
            <p>{error.detail}</p>
            <button type="button" className="btn-primary" onClick={retryRequest}>
              Coba lagi
            </button>
          </div>
        )}
      </section>

      {panelOpen && (
        <EntityPanel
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
