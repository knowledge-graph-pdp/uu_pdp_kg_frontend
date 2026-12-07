import type { ExploreEntityDetail } from "../../types";

function wikidataLink(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "www.wikidata.org" &&
      url.port === "" && url.username === "" && url.password === "" &&
      /^\/(?:wiki|entity)\/Q[1-9]\d*\/?$/.test(url.pathname) &&
      url.search === "" && url.hash === ""
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function retrievalDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long", timeZone: "UTC",
  }).format(date);
}

function mappingLabel(relation: string): string {
  if (relation === "http://www.w3.org/2004/02/skos/core#closeMatch" || relation === "skos:closeMatch") {
    return "Konsep sepadan (closeMatch)";
  }
  if (relation === "http://www.w3.org/2004/02/skos/core#relatedMatch" || relation === "skos:relatedMatch") {
    return "Konsep terkait (relatedMatch)";
  }
  return relation;
}

export default function ExternalReferences({ detail }: { detail: ExploreEntityDetail }) {
  const references = detail.external_references ?? [];
  if (references.length === 0 && detail.entity.type !== "Concept" && detail.entity.type_label !== "Konsep") {
    return null;
  }

  return (
    <section className="explore-external-section" aria-labelledby="external-reference-heading">
      <h3 id="external-reference-heading">Referensi Konsep Eksternal</h3>
      <p className="explore-external-context">
        Wikidata memberi konteks konsep, bukan dasar hukum atau penafsiran resmi UU PDP.
        Metadata ditampilkan dari salinan tersimpan, tanpa permintaan langsung ke Wikidata.
      </p>
      {references.length === 0 ? (
        <p className="explore-empty-line">Belum ada pemetaan referensi eksternal untuk konsep ini.</p>
      ) : (
        <ul className="explore-external-list">
          {references.map((reference) => {
            const href = wikidataLink(reference.source_url);
            return (
              <li key={`${reference.uri}-${reference.mapping_relation}`}>
                <h4>{reference.label}</h4>
                {reference.description && <p>{reference.description}</p>}
                {reference.aliases.length > 0 && <p>Alias: {reference.aliases.join(", ")}</p>}
                <dl>
                  <div><dt>Jenis pemetaan</dt><dd title={reference.mapping_relation}>{mappingLabel(reference.mapping_relation)}</dd></div>
                  <div><dt>Alasan pemetaan</dt><dd>{reference.mapping_reason}</dd></div>
                  <div><dt>Diambil pada</dt><dd>{retrievalDate(reference.retrieved_at)}</dd></div>
                </dl>
                {href !== null ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    Buka {reference.label} di Wikidata <span>(tab baru)</span>
                  </a>
                ) : (
                  <p>Tautan Wikidata tidak tersedia.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
