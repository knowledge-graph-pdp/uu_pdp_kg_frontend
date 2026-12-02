import { Fragment, useEffect, useRef, useState } from "react";

import { ApiError, fetchFacets, isAbort, searchProvisions } from "../../api/client";
import { EmptyState, ErrorState, SkeletonList, toApiError } from "../../components/Feedback";
import { ArrowRightIcon, CloseIcon, SearchIcon } from "../../components/icons";
import { hrefFor, navigate } from "../../router";
import type { SearchFacets, SearchHit, SearchResponse } from "../../types";

const PAGE_SIZE = 20;
const DEBOUNCE_MS = 300;
const STOP = new Set(["dan", "atau", "yang", "di", "ke", "dari", "pada", "untuk", "dengan", "data", "pasal", "ayat"]);

type View =
  | { kind: "loading" }
  | { kind: "ready"; data: SearchResponse; loadingMore: boolean }
  | { kind: "error"; error: ApiError };

interface SearchPageProps {
  initialQuery: string | null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlight({ text, query }: { text: string; query: string }) {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
  if (words.length === 0) {
    return <>{text}</>;
  }
  const pattern = new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className="hl">
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function ResultCard({ hit, query }: { hit: SearchHit; query: string }) {
  return (
    <li>
      <a className="result-card" href={hrefFor("explore", hit.id)}>
        <div className="result-head">
          <strong className="result-title">{hit.label}</strong>
          {hit.bab !== null && <span className="result-bab">{hit.bab}</span>}
        </div>
        <p className="result-summary">
          <Highlight text={hit.summary} query={query} />
        </p>
        <div className="tag-row">
          {hit.norm_types.map((type) => (
            <span key={type} className={`tag tag-${type.toLowerCase()}`}>
              {type}
            </span>
          ))}
          {hit.actors.map((actor) => (
            <span key={actor} className="tag tag-actor">
              {actor}
            </span>
          ))}
          {hit.deadline !== null && <span className="tag tag-deadline">Tenggat {hit.deadline}</span>}
          <span className="result-open">
            Buka di Explore
            <ArrowRightIcon />
          </span>
        </div>
      </a>
    </li>
  );
}

export default function SearchPage({ initialQuery }: SearchPageProps) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [debounced, setDebounced] = useState(initialQuery ?? "");
  const [actor, setActor] = useState("");
  const [normType, setNormType] = useState("");
  const [bab, setBab] = useState("");
  const [facets, setFacets] = useState<SearchFacets | null>(null);
  const [view, setView] = useState<View>({ kind: "loading" });
  const [showSparql, setShowSparql] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchFacets(controller.signal)
      .then(setFacets)
      .catch(() => setFacets(null));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setView({ kind: "loading" });
    searchProvisions({ q: debounced, actor, normType, bab, limit: PAGE_SIZE, offset: 0 }, controller.signal)
      .then((data) => setView({ kind: "ready", data, loadingMore: false }))
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setView({ kind: "error", error: toApiError(error) });
        }
      });
    return () => controller.abort();
  }, [debounced, actor, normType, bab, attempt]);

  async function loadMore() {
    if (view.kind !== "ready") {
      return;
    }
    const current = view.data;
    setView({ kind: "ready", data: current, loadingMore: true });
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const next = await searchProvisions(
        { q: debounced, actor, normType, bab, limit: PAGE_SIZE, offset: current.results.length },
        controller.signal,
      );
      setView({
        kind: "ready",
        data: { ...current, results: [...current.results, ...next.results] },
        loadingMore: false,
      });
    } catch (error) {
      if (!isAbort(error)) {
        setView({ kind: "error", error: toApiError(error) });
      }
    }
  }

  function reset() {
    setQuery("");
    setDebounced("");
    setActor("");
    setNormType("");
    setBab("");
  }

  const hasFilter = actor !== "" || normType !== "" || bab !== "" || query.trim() !== "";

  return (
    <main className="page">
      <header className="page-head">
        <span className="hero-badge">
          <i className="hero-dot" />
          Pencarian pasal
        </span>
        <h1>Cari ketentuan UU PDP</h1>
        <p>Telusuri ringkasan pasal dan ayat, lalu persempit dengan aktor, jenis norma, atau bab.</p>
      </header>

      <form
        className="ask-bar search-bar"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setDebounced(query.trim());
        }}
      >
        <SearchIcon className="ask-bar-icon" />
        <input
          type="search"
          value={query}
          placeholder="Contoh: kebocoran data, persetujuan anak, Pasal 46"
          aria-label="Kata kunci"
          maxLength={200}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query !== "" && (
          <button type="button" className="ask-bar-clear" aria-label="Hapus kata kunci" onClick={() => setQuery("")}>
            <CloseIcon />
          </button>
        )}
        <button type="submit" className="btn-primary ask-bar-submit">
          Cari
        </button>
      </form>

      <div className="filter-bar">
        <div className="segmented" role="group" aria-label="Jenis norma">
          <button
            type="button"
            className={normType === "" ? "seg seg-active" : "seg"}
            aria-pressed={normType === ""}
            onClick={() => setNormType("")}
          >
            Semua norma
          </button>
          {(facets?.norm_types ?? []).map((option) => (
            <button
              key={option.id}
              type="button"
              className={normType === option.id ? "seg seg-active" : "seg"}
              aria-pressed={normType === option.id}
              onClick={() => setNormType(option.id)}
            >
              {option.label}
              <span className="seg-count">{option.count}</span>
            </button>
          ))}
        </div>
        <label className="select-field">
          <span>Aktor</span>
          <select value={actor} onChange={(event) => setActor(event.target.value)}>
            <option value="">Semua aktor</option>
            {(facets?.actors ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.label} ({option.count})
              </option>
            ))}
          </select>
        </label>
        <label className="select-field">
          <span>Bab</span>
          <select value={bab} onChange={(event) => setBab(event.target.value)}>
            <option value="">Semua bab</option>
            {(facets?.babs ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {hasFilter && (
          <button type="button" className="link-action" onClick={reset}>
            Reset filter
          </button>
        )}
      </div>

      <div className="results results-tight">
        {view.kind === "loading" && <SkeletonList label="Menjalankan query SPARQL dan memberi peringkat..." />}

        {view.kind === "error" && (
          <ErrorState title="Pencarian gagal" error={view.error} onRetry={() => setAttempt((n) => n + 1)} />
        )}

        {view.kind === "ready" && (
          <>
            <div className="result-meta">
              <span>
                <strong>{view.data.total}</strong> ketentuan ditemukan
                {view.data.query !== "" && (
                  <>
                    {" "}
                    untuk “<strong>{view.data.query}</strong>”
                  </>
                )}
              </span>
              <span className="result-meta-actions">
                <button type="button" className="link-action" onClick={() => setShowSparql((open) => !open)}>
                  {showSparql ? "Sembunyikan SPARQL" : "Lihat SPARQL filter"}
                </button>
                <button type="button" className="link-action" onClick={() => navigate("query", view.data.sparql)}>
                  Buka di Query
                  <ArrowRightIcon />
                </button>
              </span>
            </div>
            {showSparql && <pre className="code-block">{view.data.sparql}</pre>}

            {view.data.total === 0 ? (
              <EmptyState
                title="Tidak ada pasal yang cocok"
                message="Coba kata kunci lain, gunakan istilah dalam UU (misalnya “kegagalan pelindungan” untuk kebocoran), atau longgarkan filter."
              >
                <button type="button" className="btn-primary" onClick={reset}>
                  Reset pencarian
                </button>
                <button type="button" className="btn-secondary" onClick={() => navigate("ask")}>
                  Tanyakan di Ask
                </button>
              </EmptyState>
            ) : (
              <>
                <ul className="result-list">
                  {view.data.results.map((hit) => (
                    <ResultCard key={hit.id} hit={hit} query={view.data.query} />
                  ))}
                </ul>
                {view.data.results.length < view.data.total && (
                  <div className="load-more">
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={view.loadingMore}
                      onClick={() => void loadMore()}
                    >
                      {view.loadingMore
                        ? "Memuat..."
                        : `Muat lebih banyak (${view.data.total - view.data.results.length} lagi)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
