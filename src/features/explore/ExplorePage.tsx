import { useEffect, useMemo, useState } from "react";

import { ApiError, fetchProvision, fetchProvisionIndex, isAbort } from "../../api/client";
import { EmptyState, ErrorState, SkeletonList, toApiError } from "../../components/Feedback";
import { ArrowRightIcon, NetworkIcon, SearchIcon, VerifiedIcon, WarningIcon } from "../../components/icons";
import { hrefFor, navigate } from "../../router";
import type { NormDetail, ProvisionDetail, ProvisionIndex, ProvisionRef } from "../../types";
import GraphCanvas from "./GraphCanvas";

type Load<T> = { kind: "loading" } | { kind: "ready"; data: T } | { kind: "error"; error: ApiError };

type TabKey = "rujukan" | "norma" | "sanksi" | "konsep";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

function RefList({ items, empty }: { items: ProvisionRef[]; empty: string }) {
  if (items.length === 0) {
    return <p className="muted-note">{empty}</p>;
  }
  return (
    <ul className="ref-list">
      {items.map((item) => (
        <li key={item.id}>
          <a href={hrefFor("explore", item.id)} className="ref-item">
            <strong>{item.label}</strong>
            {item.via !== null && <span className="ref-via">lewat {item.via}</span>}
            {item.summary !== "" && <span className="ref-summary">{item.summary}</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}

function NormCard({ norm }: { norm: NormDetail }) {
  const facts: [string, string][] = [];
  if (norm.actors.length > 0) facts.push(["Ditujukan kepada", norm.actors.join(", ")]);
  if (norm.deadline !== null) facts.push(["Tenggat", norm.deadline]);
  if (norm.data_categories.length > 0) facts.push(["Kategori data", norm.data_categories.join(", ")]);
  if (norm.sanction_type !== null) facts.push(["Jenis sanksi", norm.sanction_type]);
  if (norm.max_prison_years !== null) facts.push(["Pidana penjara maks.", `${norm.max_prison_years} tahun`]);
  if (norm.max_fine_rupiah !== null) facts.push(["Denda maks.", rupiah.format(norm.max_fine_rupiah)]);
  if (norm.max_fine_percent_revenue !== null)
    facts.push(["Denda administratif maks.", `${norm.max_fine_percent_revenue}% pendapatan tahunan`]);
  return (
    <article className="norm-card">
      <header>
        <span className={`tag tag-${norm.kind.toLowerCase()}`}>{norm.kind}</span>
        <a href={hrefFor("explore", norm.source_id)} className="norm-source">
          {norm.source_label}
        </a>
      </header>
      <p>{norm.summary}</p>
      {facts.length > 0 && (
        <dl className="norm-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

function IndexView({ index }: { index: ProvisionIndex }) {
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const babs = useMemo(
    () =>
      index.babs
        .map((bab) => ({
          ...bab,
          pasal: bab.pasal.filter(
            (pasal) =>
              needle === "" ||
              pasal.label.toLowerCase().includes(needle) ||
              pasal.preview.toLowerCase().includes(needle) ||
              bab.label.toLowerCase().includes(needle),
          ),
        }))
        .filter((bab) => bab.pasal.length > 0),
    [index, needle],
  );

  return (
    <>
      <div className="ask-bar search-bar index-filter">
        <SearchIcon className="ask-bar-icon" />
        <input
          type="search"
          value={filter}
          placeholder="Saring bab atau pasal, misalnya “Pasal 46” atau “sanksi”"
          aria-label="Saring daftar pasal"
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>
      {babs.length === 0 ? (
        <EmptyState title="Tidak ada pasal yang cocok" message="Ubah kata saringan atau buka halaman Search." />
      ) : (
        <div className="bab-list">
          {babs.map((bab) => (
            <section key={bab.id} className="bab-block">
              <h2>{bab.label}</h2>
              <ul className="pasal-grid">
                {bab.pasal.map((pasal) => (
                  <li key={pasal.id}>
                    <a className="pasal-tile" href={hrefFor("explore", pasal.id)}>
                      <strong>{pasal.label}</strong>
                      <span>{pasal.preview}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function DetailView({ detail }: { detail: ProvisionDetail }) {
  const [tab, setTab] = useState<TabKey>("rujukan");

  useEffect(() => {
    setTab("rujukan");
  }, [detail.id]);

  const counts: Record<TabKey, number> = {
    rujukan: detail.refers_to.length + detail.referred_by.length,
    norma: detail.norms.length,
    sanksi: detail.sanctions.length + detail.exceptions.length + detail.exception_for.length,
    konsep: detail.concepts.length,
  };
  const tabs: { key: TabKey; label: string }[] = [
    { key: "rujukan", label: "Rujukan" },
    { key: "norma", label: "Norma" },
    { key: "sanksi", label: "Sanksi & pengecualian" },
    { key: "konsep", label: "Konsep" },
  ];

  return (
    <>
      <nav className="breadcrumb" aria-label="Hierarki dokumen">
        {detail.breadcrumb.map((crumb, index) => {
          const last = index === detail.breadcrumb.length - 1;
          const linkable = crumb.kind === "pasal" || crumb.kind === "ayat" || crumb.kind === "huruf";
          return (
            <span key={crumb.id} className="crumb">
              {linkable && !last ? <a href={hrefFor("explore", crumb.id)}>{crumb.label}</a> : <span>{crumb.label}</span>}
              {!last && <span className="crumb-sep">›</span>}
            </span>
          );
        })}
      </nav>

      <div className="explore-grid">
        <article className="answer-card explore-main">
          <div className="explore-title">
            <h1>{detail.label}</h1>
            {detail.verified ? (
              <span className="status-pill status-ok">
                <VerifiedIcon />
                Terverifikasi
              </span>
            ) : (
              <span className="status-pill status-warn" title="Ringkasan belum dicek terhadap teks resmi">
                <WarningIcon />
                Belum diverifikasi
              </span>
            )}
          </div>

          {detail.summary !== "" && <p className="answer-lead explore-summary">{detail.summary}</p>}

          {detail.children.length > 0 && (
            <>
              <p className="section-label">{detail.kind === "pasal" ? "Ayat" : "Rincian"}</p>
              <ol className="child-list">
                {detail.children.map((child) => (
                  <li key={child.id}>
                    <a href={hrefFor("explore", child.id)}>
                      <strong>{child.label}</strong>
                      <span>{child.summary || "Tidak ada ringkasan."}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </>
          )}

          <div className="tab-strip" role="tablist" aria-label="Detail ketentuan">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={`tab-${item.key}`}
                aria-selected={tab === item.key}
                aria-controls={`panel-${item.key}`}
                className={tab === item.key ? "seg seg-active" : "seg"}
                onClick={() => setTab(item.key)}
              >
                {item.label}
                <span className="seg-count">{counts[item.key]}</span>
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
            {tab === "rujukan" && (
              <div className="two-col">
                <section>
                  <h3>Merujuk ke</h3>
                  <RefList items={detail.refers_to} empty="Tidak merujuk ketentuan lain." />
                </section>
                <section>
                  <h3>Dirujuk oleh</h3>
                  <RefList items={detail.referred_by} empty="Belum ada ketentuan yang merujuk ke sini." />
                </section>
              </div>
            )}
            {tab === "norma" &&
              (detail.norms.length === 0 ? (
                <p className="muted-note">Ketentuan ini tidak memuat kewajiban, hak, larangan, atau sanksi.</p>
              ) : (
                <div className="norm-grid">
                  {detail.norms.map((norm) => (
                    <NormCard key={norm.id} norm={norm} />
                  ))}
                </div>
              ))}
            {tab === "sanksi" && (
              <div className="two-col">
                <section>
                  <h3>Sanksi atas pelanggaran</h3>
                  <RefList items={detail.sanctions} empty="Tidak ada sanksi yang terhubung." />
                </section>
                <section>
                  <h3>Pengecualian</h3>
                  <RefList items={detail.exceptions} empty="Tidak ada pengecualian." />
                  {detail.exception_for.length > 0 && (
                    <>
                      <h3 className="sub-heading">Menjadi pengecualian bagi</h3>
                      <RefList items={detail.exception_for} empty="" />
                    </>
                  )}
                </section>
              </div>
            )}
            {tab === "konsep" &&
              (detail.concepts.length === 0 ? (
                <p className="muted-note">Belum ada konsep yang dianotasikan pada ketentuan ini.</p>
              ) : (
                <ul className="concept-list">
                  {detail.concepts.map((concept) => (
                    <li key={concept.id} className="concept-item">
                      <div>
                        <strong>{concept.label}</strong>
                        {concept.broader.length > 0 && (
                          <span className="concept-broader">bagian dari {concept.broader.join(", ")}</span>
                        )}
                      </div>
                      <div className="concept-meta">
                        {concept.defined_here && <span className="tag tag-hak">Didefinisikan di sini</span>}
                        {concept.occurrences > 0 && <span className="tag tag-actor">{concept.occurrences}× disebut</span>}
                        {concept.wikidata.map((url) => (
                          <a key={url} className="tag tag-link" href={url} target="_blank" rel="noreferrer">
                            Wikidata {url.split("/").pop()}
                          </a>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              ))}
          </div>

          <div className="pager">
            {detail.prev_id !== null ? (
              <a className="btn-secondary" href={hrefFor("explore", detail.prev_id)}>
                ← {detail.prev_id.replace("_", " ")}
              </a>
            ) : (
              <span />
            )}
            {detail.next_id !== null && (
              <a className="btn-secondary" href={hrefFor("explore", detail.next_id)}>
                {detail.next_id.replace("_", " ")} →
              </a>
            )}
          </div>
        </article>

        <aside className="side-column">
          <section className="side-card graph-card">
            <header className="side-card-head">
              <h2>Graf keterhubungan</h2>
              <NetworkIcon />
            </header>
            <p className="side-note">Klik simpul pasal atau ayat untuk membukanya.</p>
            <GraphCanvas
              nodes={detail.graph.nodes}
              edges={detail.graph.edges}
              focusId={detail.id}
              onOpen={(id) => navigate("explore", id)}
            />
          </section>
          <section className="quick-action">
            <header>
              <h3>Tanya tentang {detail.label}</h3>
            </header>
            <p>Ajukan pertanyaan kepatuhan dengan sitasi pasal di halaman Ask.</p>
            <button
              type="button"
              className="link-action"
              onClick={() => navigate("ask", `Apa isi ${detail.label}? Sertakan pasalnya.`)}
            >
              Buka di Ask
              <ArrowRightIcon />
            </button>
          </section>
        </aside>
      </div>
    </>
  );
}

export default function ExplorePage({ provisionId }: { provisionId: string | null }) {
  const [index, setIndex] = useState<Load<ProvisionIndex>>({ kind: "loading" });
  const [detail, setDetail] = useState<Load<ProvisionDetail>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (provisionId !== null) return;
    const controller = new AbortController();
    setIndex({ kind: "loading" });
    fetchProvisionIndex(controller.signal)
      .then((data) => setIndex({ kind: "ready", data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) setIndex({ kind: "error", error: toApiError(error) });
      });
    return () => controller.abort();
  }, [provisionId, attempt]);

  useEffect(() => {
    if (provisionId === null) return;
    const controller = new AbortController();
    setDetail({ kind: "loading" });
    fetchProvision(provisionId, controller.signal)
      .then((data) => setDetail({ kind: "ready", data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) setDetail({ kind: "error", error: toApiError(error) });
      });
    return () => controller.abort();
  }, [provisionId, attempt]);

  return (
    <main className="page">
      {provisionId === null ? (
        <>
          <header className="page-head">
            <span className="hero-badge">
              <i className="hero-dot" />
              Entity view
            </span>
            <h1>Jelajahi struktur UU PDP</h1>
            <p>Pilih pasal untuk melihat isi, hierarki, rujukan, norma, sanksi, dan graf keterhubungannya.</p>
          </header>
          {index.kind === "loading" && <SkeletonList label="Memuat daftar bab dan pasal..." />}
          {index.kind === "error" && (
            <ErrorState title="Gagal memuat daftar pasal" error={index.error} onRetry={() => setAttempt((n) => n + 1)} />
          )}
          {index.kind === "ready" && <IndexView index={index.data} />}
        </>
      ) : (
        <>
          <a className="link-action back-link" href={hrefFor("explore")}>
            ← Semua bab
          </a>
          {detail.kind === "loading" && <SkeletonList label={`Memuat ${provisionId.replaceAll("_", " ")}...`} rows={4} />}
          {detail.kind === "error" &&
            (detail.error.kind === "notfound" ? (
              <EmptyState title="Ketentuan tidak ditemukan" message={detail.error.message}>
                <a className="btn-primary" href={hrefFor("explore")}>
                  Lihat semua pasal
                </a>
                <a className="btn-secondary" href={hrefFor("search")}>
                  Cari di Search
                </a>
              </EmptyState>
            ) : (
              <ErrorState title="Gagal memuat ketentuan" error={detail.error} onRetry={() => setAttempt((n) => n + 1)} />
            ))}
          {detail.kind === "ready" && <DetailView detail={detail.data} />}
        </>
      )}
    </main>
  );
}
