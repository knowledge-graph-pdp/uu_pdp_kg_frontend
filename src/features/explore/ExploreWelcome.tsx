import { SearchIcon } from "../../components/icons";
import type { ExploreEntity } from "../../types";
import { EXPLORE_TOPICS } from "./exploreTopics";

interface ExploreWelcomeProps {
  query: string;
  searching: boolean;
  hasSearched: boolean;
  results: ExploreEntity[];
  onQueryChange: (value: string) => void;
  onSearch: () => void;
  onOpen: (entityId: string) => void;
}

/** Starting screen for Explore: a search box and plain-language topics, instead of an unexplained graph. */
export default function ExploreWelcome({
  query,
  searching,
  hasSearched,
  results,
  onQueryChange,
  onSearch,
  onOpen,
}: ExploreWelcomeProps) {
  return (
    <div className="explore-welcome">
      <header className="explore-welcome-head">
        <span className="explore-welcome-kicker">Jelajahi UU PDP</span>
        <h1>Lihat bagaimana pasal-pasal saling terhubung</h1>
        <p>
          Pilih topik di bawah atau cari pasal. Kamu akan melihat peta kecil: pasal yang kamu pilih di tengah, dan
          aturan, sanksi, serta pasal lain yang berhubungan di sekelilingnya.
        </p>
      </header>

      <form
        className="explore-welcome-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch();
        }}
      >
        <SearchIcon />
        <input
          type="search"
          value={query}
          maxLength={120}
          placeholder="Cari pasal atau istilah, misalnya: Pasal 46, persetujuan, data anak"
          aria-label="Cari pasal atau istilah"
          onChange={(event) => onQueryChange(event.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={searching || query.trim().length < 2}>
          {searching ? "Mencari…" : "Cari"}
        </button>
      </form>

      {hasSearched && (
        <section className="explore-welcome-results" aria-label="Hasil pencarian" aria-live="polite">
          {searching && <p>Mencari…</p>}
          {!searching && results.length === 0 && <p>Tidak ada yang cocok. Coba kata lain atau pilih topik.</p>}
          {!searching && results.length > 0 && (
            <ul>
              {results.map((entity) => (
                <li key={entity.id}>
                  <button type="button" onClick={() => onOpen(entity.id)}>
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

      <section aria-label="Topik populer">
        <h2 className="explore-welcome-subtitle">Atau mulai dari topik ini</h2>
        <ul className="explore-topics">
          {EXPLORE_TOPICS.map((topic) => (
            <li key={topic.id}>
              <button type="button" className="explore-topic" onClick={() => onOpen(topic.id)}>
                <span className="explore-topic-icon" aria-hidden="true">
                  {topic.icon}
                </span>
                <strong>{topic.title}</strong>
                <small>{topic.description}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
