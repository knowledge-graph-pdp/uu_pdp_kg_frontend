import { useEffect, useRef, useState } from "react";

import { ApiError, fetchExamples, isAbort, runSparql } from "../../api/client";
import { EmptyState, ErrorState, toApiError } from "../../components/Feedback";
import { SendIcon, WarningIcon } from "../../components/icons";
import { hrefFor } from "../../router";
import type { SparqlExample, SparqlResult, SparqlTerm } from "../../types";

type View =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; result: SparqlResult }
  | { kind: "error"; error: ApiError };

const PREFIXES: [string, string][] = [
  ["pdp", "https://pdp-graph.example.org/ontology#"],
  ["d", "https://pdp-graph.example.org/data/"],
  ["rdfs", "http://www.w3.org/2000/01/rdf-schema#"],
  ["rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"],
  ["skos", "http://www.w3.org/2004/02/skos/core#"],
  ["xsd", "http://www.w3.org/2001/XMLSchema#"],
  ["dcterms", "http://purl.org/dc/terms/"],
  ["owl", "http://www.w3.org/2002/07/owl#"],
];

const STARTER = `PREFIX pdp: <https://pdp-graph.example.org/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

SELECT ?pasal ?label ?ringkasan WHERE {
  ?pasal a pdp:Pasal ;
         rdfs:label ?label .
  OPTIONAL { ?pasal pdp:ringkasan ?ringkasan }
}
ORDER BY ?pasal
LIMIT 20
`;

const DOWNLOAD_ROWS_LABEL = "Unduh CSV";

function compact(uri: string): string {
  for (const [prefix, base] of PREFIXES) {
    if (uri.startsWith(base)) return `${prefix}:${uri.slice(base.length)}`;
  }
  return uri;
}

function Cell({ term }: { term: SparqlTerm | null }) {
  if (term === null) {
    return <span className="cell-null">—</span>;
  }
  if (term.type === "uri") {
    if (term.provision_id !== null) {
      return (
        <a className="cell-link" href={hrefFor("explore", term.provision_id)} title={term.value}>
          {compact(term.value)}
        </a>
      );
    }
    return (
      <span className="cell-uri" title={term.value}>
        {compact(term.value)}
      </span>
    );
  }
  return (
    <span className="cell-literal">
      {term.value}
      {term.lang !== null && <span className="cell-meta">@{term.lang}</span>}
    </span>
  );
}

function toCsv(result: SparqlResult): string {
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  const lines = [result.columns.map(escape).join(",")];
  for (const row of result.rows) {
    lines.push(row.map((term) => escape(term?.value ?? "")).join(","));
  }
  return lines.join("\n");
}

function download(result: SparqlResult) {
  const blob = new Blob([toCsv(result)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pdp-graph-query.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function QueryPage({ initialQuery }: { initialQuery: string | null }) {
  const [query, setQuery] = useState(initialQuery ?? STARTER);
  const [examples, setExamples] = useState<SparqlExample[] | null>(null);
  const [examplesError, setExamplesError] = useState<ApiError | null>(null);
  const [activeExample, setActiveExample] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialQuery !== null) setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const controller = new AbortController();
    fetchExamples(controller.signal)
      .then(setExamples)
      .catch((error: unknown) => {
        if (!isAbort(error)) setExamplesError(toApiError(error));
      });
    return () => {
      controller.abort();
      controllerRef.current?.abort();
    };
  }, []);

  async function run(text = query) {
    if (text.trim() === "") return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setView({ kind: "running" });
    try {
      const result = await runSparql(text, controller.signal);
      setView({ kind: "done", result });
    } catch (error) {
      if (!isAbort(error)) setView({ kind: "error", error: toApiError(error) });
    }
  }

  function pick(example: SparqlExample) {
    setActiveExample(example.id);
    setQuery(example.query);
    void run(example.query);
  }

  return (
    <main className="page">
      <header className="page-head">
        <span className="hero-badge">
          <i className="hero-dot" />
          Query console
        </span>
        <h1>Query graf dengan SPARQL</h1>
        <p>
          Jalankan query baca-saja atas graf UU PDP dan anotasi konsepnya. Mulai dari contoh competency question di
          samping.
        </p>
      </header>

      <div className="query-grid">
        <aside className="side-card example-panel" aria-label="Contoh query">
          <header className="side-card-head">
            <h2>Contoh query</h2>
          </header>
          {examples === null && examplesError === null && <p className="muted-note">Memuat contoh...</p>}
          {examplesError !== null && <p className="muted-note">Contoh tidak dapat dimuat: {examplesError.message}</p>}
          <ul className="example-list">
            {(examples ?? []).map((example) => (
              <li key={example.id}>
                <button
                  type="button"
                  className={activeExample === example.id ? "example-item example-active" : "example-item"}
                  onClick={() => pick(example)}
                >
                  <strong>{example.title}</strong>
                  <span>{example.description}</span>
                </button>
              </li>
            ))}
          </ul>
          <details className="prefix-help">
            <summary>Prefix yang otomatis tersedia</summary>
            <ul>
              {PREFIXES.map(([prefix, base]) => (
                <li key={prefix}>
                  <code>{prefix}:</code> {base}
                </li>
              ))}
            </ul>
          </details>
        </aside>

        <section className="query-main">
          <div className="editor-card">
            <label htmlFor="sparql-editor" className="editor-label">
              Editor SPARQL
              <span>Ctrl/⌘ + Enter untuk menjalankan</span>
            </label>
            <textarea
              id="sparql-editor"
              className="sparql-editor"
              value={query}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              rows={14}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveExample(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void run();
                }
                if (event.key === "Tab" && !event.shiftKey) {
                  event.preventDefault();
                  const target = event.currentTarget;
                  const start = target.selectionStart;
                  const end = target.selectionEnd;
                  const next = `${query.slice(0, start)}  ${query.slice(end)}`;
                  setQuery(next);
                  requestAnimationFrame(() => target.setSelectionRange(start + 2, start + 2));
                }
              }}
            />
            <div className="editor-actions">
              <span className="muted-note">Hanya SELECT, ASK, CONSTRUCT, DESCRIBE. Batas 10 detik dan 1.000 baris.</span>
              <div className="editor-buttons">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setQuery(STARTER);
                    setActiveExample(null);
                    setView({ kind: "idle" });
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={view.kind === "running" || query.trim() === ""}
                  onClick={() => void run()}
                >
                  <SendIcon />
                  {view.kind === "running" ? "Menjalankan..." : "Run"}
                </button>
              </div>
            </div>
          </div>

          <div className="query-result">
            {view.kind === "idle" && (
              <EmptyState
                title="Belum ada hasil"
                message="Tulis query atau pilih contoh di samping, lalu tekan Run."
                icon="?"
              />
            )}
            {view.kind === "running" && (
              <section className="loading-card" aria-busy="true">
                <p className="loading-label">Menjalankan query atas graf...</p>
                <span className="skeleton skeleton-line" style={{ width: "100%", height: 120 }} />
              </section>
            )}
            {view.kind === "error" &&
              (view.error.kind === "invalid" || view.error.kind === "timeout" ? (
                <section className="query-error" role="alert">
                  <WarningIcon />
                  <div>
                    <strong>{view.error.kind === "timeout" ? "Query terlalu lama" : "Query ditolak"}</strong>
                    <p>{view.error.message}</p>
                  </div>
                </section>
              ) : (
                <ErrorState title="Query gagal dijalankan" error={view.error} onRetry={() => void run()} />
              ))}
            {view.kind === "done" && (
              <>
                <div className="result-meta">
                  <span>
                    {view.result.kind === "ask" ? (
                      <>Hasil ASK</>
                    ) : (
                      <>
                        <strong>{view.result.row_count}</strong> baris
                      </>
                    )}{" "}
                    · {view.result.elapsed_ms} ms
                    {view.result.truncated && (
                      <span className="tag tag-larangan truncated-tag">Dipotong pada {view.result.row_count} baris</span>
                    )}
                  </span>
                  {view.result.kind !== "ask" && view.result.row_count > 0 && (
                    <button type="button" className="link-action" onClick={() => download(view.result)}>
                      {DOWNLOAD_ROWS_LABEL}
                    </button>
                  )}
                </div>
                {view.result.kind === "ask" ? (
                  <div className={view.result.boolean ? "ask-result ask-true" : "ask-result ask-false"}>
                    {view.result.boolean ? "true — pola ditemukan di graf" : "false — pola tidak ditemukan"}
                  </div>
                ) : view.result.row_count === 0 ? (
                  <EmptyState title="Query tidak mengembalikan baris" message="Pola tidak cocok dengan data. Periksa IRI, prefix, atau filter." />
                ) : (
                  <div className="table-wrap">
                    <table className="result-table">
                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          {view.result.columns.map((column) => (
                            <th key={column} scope="col">
                              ?{column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {view.result.rows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            <td className="cell-index">{rowIndex + 1}</td>
                            {row.map((term, cellIndex) => (
                              <td key={cellIndex}>
                                <Cell term={term} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
