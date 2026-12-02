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

export interface AskResponse {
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

// --------------------------------------------------------------- explore

export type ProvisionKind = "pasal" | "ayat" | "huruf";

export interface ProvisionRef {
  id: string;
  label: string;
  kind: ProvisionKind;
  summary: string;
  via: string | null;
}

export interface Crumb {
  id: string;
  label: string;
  kind: "dokumen" | "bab" | ProvisionKind;
}

export interface NormDetail {
  id: string;
  kind: string;
  summary: string;
  source_id: string;
  source_label: string;
  actors: string[];
  deadline: string | null;
  data_categories: string[];
  sanction_type: string | null;
  max_prison_years: number | null;
  max_fine_rupiah: number | null;
  max_fine_percent_revenue: number | null;
}

export interface ConceptRef {
  id: string;
  label: string;
  occurrences: number;
  defined_here: boolean;
  broader: string[];
  wikidata: string[];
}

export type ExploreNodeType =
  | "focus"
  | "pasal"
  | "ayat"
  | "huruf"
  | "bab"
  | "norm"
  | "sanksi"
  | "actor"
  | "concept";

export interface ExploreNode {
  id: string;
  label: string;
  type: ExploreNodeType;
  provision_id: string | null;
}

export interface ExploreEdge {
  source: string;
  target: string;
  relation: string;
}

export interface ProvisionDetail {
  id: string;
  label: string;
  kind: ProvisionKind;
  number: number;
  summary: string;
  verified: boolean;
  breadcrumb: Crumb[];
  children: ProvisionRef[];
  refers_to: ProvisionRef[];
  referred_by: ProvisionRef[];
  norms: NormDetail[];
  sanctions: ProvisionRef[];
  exceptions: ProvisionRef[];
  exception_for: ProvisionRef[];
  concepts: ConceptRef[];
  graph: { nodes: ExploreNode[]; edges: ExploreEdge[] };
  prev_id: string | null;
  next_id: string | null;
}

export interface PasalEntry {
  id: string;
  label: string;
  number: number;
  preview: string;
}

export interface ProvisionIndex {
  document: string;
  babs: { id: string; label: string; pasal: PasalEntry[] }[];
}

// ----------------------------------------------------------------- query

export interface SparqlTerm {
  type: "uri" | "literal" | "bnode";
  value: string;
  datatype: string | null;
  lang: string | null;
  provision_id: string | null;
}

export interface SparqlResult {
  kind: "select" | "ask" | "construct" | "describe";
  columns: string[];
  rows: (SparqlTerm | null)[][];
  boolean: boolean | null;
  row_count: number;
  truncated: boolean;
  elapsed_ms: number;
}

export interface SparqlExample {
  id: string;
  title: string;
  description: string;
  query: string;
}
