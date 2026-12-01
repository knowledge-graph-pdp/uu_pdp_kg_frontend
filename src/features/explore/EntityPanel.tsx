import { NetworkIcon, VerifiedIcon, WarningIcon } from "../../components/icons";
import type { ExploreEntityDetail, ExploreLink, ExploreMention } from "../../types";

interface EntityPanelProps {
  detail: ExploreEntityDetail | null;
  loading: boolean;
  onSelect: (entityId: string) => void;
}

function VerificationBadge({ verified }: { verified: boolean | null }) {
  if (verified === true) {
    return (
      <span className="explore-verified explore-verified-ok">
        <VerifiedIcon />
        Terverifikasi
      </span>
    );
  }
  if (verified === false) {
    return (
      <span className="explore-verified explore-verified-warn">
        <WarningIcon />
        Belum diverifikasi
      </span>
    );
  }
  return (
    <span className="explore-verified">
      Status tidak tercatat
    </span>
  );
}

function LinkList({
  title,
  links,
  onSelect,
}: {
  title: string;
  links: ExploreLink[];
  onSelect: (entityId: string) => void;
}) {
  return (
    <section className="explore-link-section">
      <header>
        <h3>{title}</h3>
        <span>{links.length}</span>
      </header>
      {links.length === 0 ? (
        <p className="explore-empty-line">Tidak ada relasi.</p>
      ) : (
        <ul className="explore-link-list">
          {links.map((link) => (
            <li key={`${link.direction}-${link.predicate}-${link.entity.id}`}>
              <button type="button" onClick={() => onSelect(link.entity.id)}>
                <small>{link.predicate_label}</small>
                <strong>{link.entity.label}</strong>
                <span>{link.entity.type_label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MentionList({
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
      <header>
        <h3>Penyebutan konsep</h3>
        <span>{mentions.length}</span>
      </header>
      <ul className="explore-mention-list">
        {mentions.map((mention) => {
          const related = mention.concept.id === selectedId ? mention.provision : mention.concept;
          return (
            <li key={mention.id}>
              <button
                type="button"
                onClick={() => onSelect(related.id)}
              >
                <strong>{related.label}</strong>
                <span>{related.type_label}</span>
                <small>{mention.occurrences} kemunculan</small>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function EntityPanel({ detail, loading, onSelect }: EntityPanelProps) {
  if (loading) {
    return (
      <aside className="explore-detail">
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
        <NetworkIcon />
        <h2>Pilih entitas</h2>
        <p>Klik hasil pencarian atau node pada graf untuk melihat detail dan triple aslinya.</p>
      </aside>
    );
  }

  const {
    entity,
    outgoing,
    incoming,
    mentions,
    triples,
  } = detail;

  return (
    <aside className="explore-detail">
      <header className="explore-detail-head">
        <span className="explore-type">{entity.type_label}</span>
        <h2>{entity.label}</h2>
        <code>{entity.id}</code>
        <VerificationBadge verified={entity.verified} />
      </header>

      {entity.summary !== null && <p className="explore-summary">{entity.summary}</p>}

      <LinkList title="Relasi keluar" links={outgoing} onSelect={onSelect} />
      <LinkList title="Relasi masuk" links={incoming} onSelect={onSelect} />
      <MentionList
        mentions={mentions}
        selectedId={entity.id}
        onSelect={onSelect}
      />

      <section className="explore-triple-section">
        <header>
          <h3>Triple asli</h3>
          <span>{triples.length}</span>
        </header>
        <ul className="explore-triple-list">
          {triples.map((triple) => (
            <li key={`${triple.subject}-${triple.predicate}-${triple.object}`}>
              <span title={triple.subject}>{triple.subject_label}</span>
              <small>{triple.predicate_label}</small>
              <span title={triple.object}>{triple.object_label}</span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
