export type TabId = "ask" | "search" | "explore" | "query";

export type LegalBasisKind = "pasal" | "sanksi";

export interface AnswerText {
  lead: string;
  highlights: string[];
  detail: string;
}

export interface LegalBasis {
  label: string;
  kind: LegalBasisKind;
}

export interface NormRow {
  label: string;
  value: string;
  tone: "accent" | "neutral";
}

export interface GraphNode {
  id: string;
  label: string;
  level: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface GraphView {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphLink {
  title: string;
  detail: string;
  degrees: number;
}

export interface QuickAction {
  title: string;
  text: string;
}

export interface SourceEvidence {
  id: string;
  label: string;
  source_text: string | null;
  source_url: string | null;
  source_document_sha256?: string | null;
  source_page?: number | null;
  source_pages?: number[];
  page_scope?: string | null;
  page_evidence_url?: string | null;
  page_evidence_sha256?: string | null;
  verified: boolean;
  provenance_status?: string;
}
export interface AskResponse {
  generation_mode?: "llm" | "extractive" | "fallback";
  fallback_reason?: string | null;
  context_ids?: string[];
  cited_ids?: string[];
  verification_status?: "source_grounded" | "graph_only" | "unverified";
  source_evidence?: SourceEvidence[];
  status: "answered" | "refused";
  question: string;
  message: string | null;
  answer: AnswerText | null;
  legal_basis: LegalBasis[];
  norm_summary: NormRow[];
  graph: GraphView | null;
  graph_link: GraphLink | null;
  adjustment_note: string | null;
  quick_action: QuickAction | null;
}

// ---------------------------------------------------------------- search

export type NormType = "Kewajiban" | "Hak" | "Larangan" | "Sanksi";

export interface SearchHit {
  id: string;
  label: string;
  kind: ProvisionKind;
  number: number;
  bab: string | null;
  summary: string;
  norm_types: string[];
  actors: string[];
  deadline: string | null;
  score: number | null;
}

export interface SearchResponse {
  query: string;
  filters: { actor: string | null; norm_type: NormType | null; bab: string | null };
  sparql: string;
  total: number;
  results: SearchHit[];
}

export interface FacetOption {
  id: string;
  label: string;
  count: number;
}

export interface SearchFacets {
  actors: FacetOption[];
  norm_types: FacetOption[];
  babs: FacetOption[];
}

export type ProvisionKind = "pasal" | "ayat" | "huruf";

// ---------------------------------------------------------------- explore

export interface ExploreEntity {
  id: string;
  label: string;
  type: string;
  type_label: string;
  summary: string | null;
  verified: boolean | null;
}

export interface ExploreSearchResponse {
  query: string;
  results: ExploreEntity[];
}

export interface ExploreLink {
  entity: ExploreEntity;
  predicate: string;
  predicate_label: string;
  direction: "in" | "out";
}

export interface ExploreTriple {
  subject: string;
  predicate: string;
  object: string;
  subject_label: string;
  predicate_label: string;
  object_label: string;
}

export interface ExploreMention {
  id: string;
  concept: ExploreEntity;
  provision: ExploreEntity;
  occurrences: number;
}

export interface ExploreExternalReference {
  uri: string;
  label: string;
  description: string | null;
  aliases: string[];
  mapping_relation: string;
  mapping_reason: string;
  retrieved_at: string;
  source_url: string;
}

export interface ExploreEntityDetail {
  entity: ExploreEntity;
  outgoing: ExploreLink[];
  incoming: ExploreLink[];
  mentions: ExploreMention[];
  triples: ExploreTriple[];
  external_references?: ExploreExternalReference[];
}

export interface ExploreGraphNode {
  id: string;
  label: string;
  type: string;
  type_label: string;
  category: "Kewajiban" | "Sanksi" | "Hak" | "Larangan" | "Netral";
  level: number;
  /** Directly related entities this graph does not show (0 when older APIs omit it). */
  hidden?: number;
}

export interface ExploreGraphEdge {
  source: string;
  target: string;
  predicate: string;
  label: string;
}

export interface ExploreGraphTriple {
  subject: string;
  predicate: string;
  object: string;
}

export interface ExploreGraph {
  center: string;
  depth: number;
  /** Entities left out because of the graph size limit. */
  truncated?: number;
  nodes: ExploreGraphNode[];
  edges: ExploreGraphEdge[];
  triples: ExploreGraphTriple[];
}
