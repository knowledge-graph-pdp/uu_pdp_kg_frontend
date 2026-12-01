import { useEffect, useRef, useState } from "react";

import { ExploreError, fetchEntity, fetchGraph, isAbort, searchEntities } from "../../api/explore";
import { NetworkIcon, SearchIcon } from "../../components/icons";
import type { ExploreEntity, ExploreEntityDetail, ExploreGraph } from "../../types";
import EntityPanel from "./EntityPanel";
import GraphCanvas from "./GraphCanvas";

type ErrorContext = "search" | "selection";

function toEntityId(identifier: string): string {
  if (!identifier.includes("://")) {
    return identifier;
  }
  return identifier.split(/[/#]/).pop() ?? identifier;
}

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExploreEntity[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExploreEntityDetail | null>(null);
  const [graph, setGraph] = useState<ExploreGraph | null>(null);
  const [depth, setDepth] = useState(1);
  const [searching, setSearching] = useState(false);
  const [loadingSelection, setLoadingSelection] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<ExploreError | null>(null);
  const [errorContext, setErrorContext] = useState<ErrorContext>("search");
  const searchController = useRef<AbortController | null>(null);
  const selectionController = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      searchController.current?.abort();
      selectionController.current?.abort();
    };
  }, []);

  async function loadEntity(entityId: string, nextDepth: number) {
    const id = toEntityId(entityId);
    selectionController.current?.abort();
    const controller = new AbortController();
    selectionController.current = controller;
    setSelectedId(id);
    setLoadingSelection(true);
    setError(null);
    setDetail(null);
    setGraph(null);

    try {
      const [entityData, graphData] = await Promise.all([
        fetchEntity(id, controller.signal),
        fetchGraph(id, nextDepth, controller.signal),
      ]);
      setDetail(entityData);
      setGraph(graphData);
    } catch (requestError) {
      if (isAbort(requestError)) {
        return;
      }
      if (requestError instanceof ExploreError) {
        setError(requestError);
      } else {
        setError(
          new ExploreError(
            "server",
            "Terjadi kesalahan tak terduga saat memuat graf.",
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
    setError(null);

    try {
      const payload = await searchEntities(text, controller.signal);
      setResults(payload.results);
      if (payload.results.length > 0) {
        await loadEntity(payload.results[0].id, depth);
      } else {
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
            "Terjadi kesalahan tak terduga saat mencari entitas.",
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
    if (toEntityId(entityId) === selectedId) {
      return;
    }
    void loadEntity(entityId, depth);
  }

  function changeDepth(nextDepth: number) {
    if (nextDepth === depth) {
      return;
    }
    setDepth(nextDepth);
    if (selectedId !== null) {
      void loadEntity(selectedId, nextDepth);
    }
  }

  function retryRequest() {
    if (errorContext === "selection" && selectedId !== null) {
      void loadEntity(selectedId, depth);
      return;
    }
    void runSearch(query);
  }

  return (
    <main className="explore-page">
      <section className="explore-hero">
        <span className="hero-badge">
          <NetworkIcon />
          Entity View
        </span>
        <h1>Telusuri entitas dan relasi UU PDP.</h1>
        <p>Cari pasal, ayat, norma, aktor, atau konsep, lalu telusuri subgraf dan triple aslinya.</p>
      </section>

      <form
        className="explore-search"
        onSubmit={(event) => {
          event.preventDefault();
          void runSearch(query);
        }}
      >
        <SearchIcon className="explore-search-icon" />
        <input
          type="search"
          value={query}
          maxLength={120}
          placeholder="Cari entitas: Pasal 46, Pengendali, Data biometrik..."
          aria-label="Cari entitas"
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={searching || query.trim().length < 2}>
          {searching ? "Mencari..." : "Telusuri"}
        </button>
      </form>

      {error !== null && (
        <div className="explore-error" role="alert">
          <div>
            <strong>{error.message}</strong>
            <span>{error.detail}</span>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={retryRequest}
          >
            Coba lagi
          </button>
        </div>
      )}

      <div className="explore-workspace">
        <aside className="explore-results">
          <header>
            <h2>Hasil</h2>
            <span aria-live="polite">{results.length}</span>
          </header>

          {!hasSearched && (
            <div className="explore-results-note">
              <NetworkIcon />
              <p>Mulai dengan mencari nama pasal, norma, aktor, atau konsep.</p>
            </div>
          )}

          {hasSearched && !searching && results.length === 0 && (
            <p className="explore-empty-line">Tidak ada entitas yang cocok.</p>
          )}

          <ul className="explore-result-list">
            {results.map((entity) => (
              <li key={entity.id}>
                <button
                  type="button"
                  className={
                    entity.id === selectedId
                      ? "explore-result explore-result-active"
                      : "explore-result"
                  }
                  onClick={() => selectEntity(entity.id)}
                >
                  <span className="explore-result-type">{entity.type_label}</span>
                  <strong>{entity.label}</strong>
                  {entity.summary !== null && <small>{entity.summary}</small>}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="explore-graph-card">
          <header className="explore-graph-head">
            <div>
              <h2>Graf entitas</h2>
              <span>
                {graph === null
                  ? "Belum ada graf"
                  : `${graph.nodes.length} node · ${graph.edges.length} relasi`}
              </span>
            </div>
            <div className="explore-depth" role="group" aria-label="Kedalaman graf">
              {[1, 2, 3].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={value === depth ? "explore-depth-active" : undefined}
                  disabled={selectedId === null || loadingSelection}
                  aria-pressed={value === depth}
                  onClick={() => changeDepth(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </header>

          <div className="explore-graph-body">
            {graph !== null && <GraphCanvas graph={graph} onSelect={selectEntity} />}
            {graph === null && !loadingSelection && (
              <div className="explore-graph-empty">
                <NetworkIcon />
                <p>Pilih entitas untuk menampilkan subgraf di sini.</p>
              </div>
            )}
            {loadingSelection && (
              <div className="explore-graph-loading">
                <span />
                <p>Memuat subgraf...</p>
              </div>
            )}
          </div>
        </section>

        <EntityPanel detail={detail} loading={loadingSelection} onSelect={selectEntity} />
      </div>
    </main>
  );
}
