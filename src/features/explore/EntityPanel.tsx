import type { ExploreEntityDetail, ExploreLink, ExploreMention, TabId } from "../../types";
import { askQuestionFor, searchQueryFor } from "./entityActions";
import ExternalReferences from "./ExternalReferences";

interface EntityPanelProps {
  detail: ExploreEntityDetail | null;
  loading: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId, param?: string | null) => void;
  onSelect: (entityId: string) => void;
}

function relationBadge(link: ExploreLink): string {
  const pasal = link.entity.label.match(/^Pasal\s+(\d+)/i);
  if (pasal !== null) {
    return `Ps.${pasal[1]}`;
  }
  if (link.entity.type_label === "Kewajiban") {
    return "Wajib";
  }
  if (link.entity.type_label === "Larangan") {
    return "Larang";
  }
  return link.entity.type_label.slice(0, 6);
}

function RelationList({
  incoming,
  outgoing,
  onSelect,
}: {
  incoming: ExploreLink[];
  outgoing: ExploreLink[];
  onSelect: (entityId: string) => void;
}) {
  const links = [...outgoing, ...incoming];

  return (
    <section className="explore-link-section">
      <h3>Koneksi entitas</h3>
      {links.length === 0 ? (
        <p className="explore-empty-line">Tidak ada relasi langsung.</p>
      ) : (
        <ul className="explore-link-list">
          {links.map((link) => (
            <li key={`${link.direction}-${link.predicate}-${link.entity.id}`}>
              <button type="button" onClick={() => onSelect(link.entity.id)}>
                <span className="explore-link-direction" aria-hidden="true">
                  {link.direction === "out" ? "→" : "←"}
                </span>
                <span className="explore-link-entity-type">{relationBadge(link)}</span>
                <span className="explore-link-copy">
                  <strong>{link.entity.label}</strong>
                  <small>{link.predicate_label}</small>
                </span>
                <span className="explore-link-open" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RelatedConcepts({
  mentions,
  selectedId,
  onSelect,
}: {
  mentions: ExploreMention[];
  selectedId: string;
  onSelect: (entityId: string) => void;
}) {
  if (mentions.length === 0) {
    return null;
  }

  return (
    <section className="explore-mention-section">
      <h3>Konsep terkait</h3>
      <ul className="explore-mention-list">
        {mentions.map((mention) => {
          const related = mention.concept.id === selectedId ? mention.provision : mention.concept;
          return (
            <li key={mention.id}>
              <button type="button" onClick={() => onSelect(related.id)}>
                {related.label}
                <span aria-hidden="true">↗</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function normLabel(detail: ExploreEntityDetail): string | null {
  const predicates = detail.outgoing.map((link) => link.predicate_label.toLocaleLowerCase("id-ID"));
  if (predicates.some((predicate) => predicate.includes("mewajibkan"))) {
    return "Kewajiban";
  }
  if (predicates.some((predicate) => predicate.includes("hak"))) {
    return "Hak";
  }
  if (predicates.some((predicate) => predicate.includes("melarang"))) {
    return "Larangan";
  }
  if (predicates.some((predicate) => predicate.includes("sanksi"))) {
    return "Sanksi";
  }
  return null;
}

export default function EntityPanel({
  detail,
  loading,
  onClose,
  onNavigate,
  onSelect,
}: EntityPanelProps) {
  if (loading) {
    return (
      <aside className="explore-detail" aria-label="Memuat detail entitas">
        <div className="explore-detail-skeleton">
          <span />
          <span />
          <span />
          <span />
        </div>
      </aside>
    );
  }

  if (detail === null) {
    return (
      <aside className="explore-detail explore-detail-empty">
        <button type="button" className="explore-detail-close" aria-label="Tutup panel" onClick={onClose}>
          ×
        </button>
        <h2>Pilih entitas</h2>
        <p>Klik node untuk melihat ringkasan dan relasinya.</p>
      </aside>
    );
  }

  const { entity, outgoing, incoming, mentions, triples } = detail;
  const category = normLabel(detail);
  const question = askQuestionFor(entity);

  return (
    <aside className="explore-detail">
      <header className="explore-detail-head">
        <button type="button" className="explore-detail-close" aria-label="Tutup panel" onClick={onClose}>
          ×
        </button>
        <div className="explore-detail-kicker">
          <span>{entity.label.toLocaleUpperCase("id-ID")}</span>
          <small>UU PDP</small>
        </div>
        <h2>{entity.label}</h2>
        <div className="explore-detail-tags">
          {category !== null && <span>{category}</span>}
          <span>{entity.type_label}</span>
        </div>
        <p className="explore-breadcrumb">UU PDP › {entity.type_label} › {entity.label}</p>
        {entity.verified === false && (
          <p className="explore-verification">Status verifikasi sumber: belum diverifikasi</p>
        )}
      </header>

      <div className="explore-detail-body">
        {entity.summary !== null && (
          <section className="explore-summary-section">
            <h3>Ringkasan</h3>
            <p>{entity.summary}</p>
          </section>
        )}

        <RelationList incoming={incoming} outgoing={outgoing} onSelect={onSelect} />
        <RelatedConcepts mentions={mentions} selectedId={entity.id} onSelect={onSelect} />
        <ExternalReferences detail={detail} />

        <details className="explore-triple-section">
          <summary>Triple sumber <span>{triples.length}</span></summary>
          <ul className="explore-triple-list">
            {triples.map((triple) => (
              <li key={`${triple.subject}-${triple.predicate}-${triple.object}`}>
                <span title={triple.subject}>{triple.subject_label}</span>
                <small>{triple.predicate_label}</small>
                <span title={triple.object}>{triple.object_label}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <footer className="explore-detail-actions">
        <button type="button" className="btn-primary" onClick={() => onNavigate("search", searchQueryFor(entity))}>
          Buka di Search
        </button>
        {question !== null && (
          <button
            type="button"
            className="btn-secondary"
            title={question}
            onClick={() => onNavigate("ask", question)}
          >
            Tanya AI
          </button>
        )}
      </footer>
    </aside>
  );
}
