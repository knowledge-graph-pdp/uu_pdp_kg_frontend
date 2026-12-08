import type { ExploreGraph, ExploreGraphEdge, ExploreGraphNode } from "../../types";

const ONTOLOGY = "https://pdp-graph.example.org/ontology#";
const SKOS = "http://www.w3.org/2004/02/skos/core#";

// Inverse predicate -> [canonical predicate, canonical label]. Only one direction is drawn.
const INVERSES: Record<string, [string, string]> = {
  [`${ONTOLOGY}referredBy`]: [`${ONTOLOGY}refersTo`, "merujuk"],
  [`${ONTOLOGY}isExceptionFor`]: [`${ONTOLOGY}hasException`, "memiliki pengecualian"],
  [`${ONTOLOGY}partOf`]: [`${ONTOLOGY}hasPart`, "memiliki bagian"],
  [`${SKOS}narrower`]: [`${SKOS}broader`, "lebih umum"],
};

const NORM_TYPES = new Set(["Kewajiban", "Hak", "Larangan", "Sanksi", "Norm"]);
const MAX_LABEL = 28;

// Order of node kinds around a parent, so related kinds sit next to each other on a ring.
const TYPE_ORDER = [
  "Bab", "Pasal", "Ayat", "Huruf", "Kewajiban", "Hak", "Larangan", "Sanksi", "Norm",
  "Actor", "DataCategory", "Deadline", "Concept", "ConceptScheme", "LegalDocument",
];

export interface MergedEdge {
  id: string;
  source: string;
  target: string;
  predicate: string;
  label: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface RadialLayout {
  positions: Map<string, Point>;
  /** Ids of merged edges that form the BFS spanning tree from the centre. */
  treeEdges: Set<string>;
}

/** Short, unambiguous label for a node, e.g. "Ps 46 (1)", "Kewajiban 42 (1)", "Bab VI". */
export function nodeLabel(node: ExploreGraphNode): string {
  const { label, type } = node;
  if (type === "Ayat" || type === "Huruf") {
    const match = /^Pasal\s+(\d+)(?:\s+ayat\s*\((\d+)\))?(?:\s+huruf\s+([a-z]))?/i.exec(label);
    if (match !== null) {
      return ["Ps", match[1], match[2] ? `(${match[2]})` : "", match[3] ?? ""].filter(Boolean).join(" ");
    }
  }
  if (NORM_TYPES.has(type)) {
    const match = /^(\S+)\s+pada\s+Pasal\s+(\d+)(?:\s+ayat\s*\((\d+)\))?(?:\s+huruf\s+([a-z]))?/i.exec(label);
    if (match !== null) {
      return [match[1], match[2], match[3] ? `(${match[3]})` : "", match[4] ?? ""].filter(Boolean).join(" ");
    }
  }
  if (type === "Bab") {
    const match = /^Bab\s+[IVXLC]+/i.exec(label);
    if (match !== null) {
      return match[0];
    }
  }
  if (type === "LegalDocument") {
    const match = /Nomor\s+(\d+)\s+Tahun\s+(\d+)/i.exec(label);
    if (match !== null) {
      return `UU ${match[1]}/${match[2]}`;
    }
  }
  return label.length > MAX_LABEL ? `${label.slice(0, MAX_LABEL - 1).trimEnd()}…` : label;
}

/** Collapse inverse predicates and repeated relations so each node pair has a single edge. */
export function mergeEdges(edges: ExploreGraphEdge[]): MergedEdge[] {
  const byPair = new Map<string, MergedEdge>();
  for (const edge of edges) {
    const inverse = INVERSES[edge.predicate];
    const source = inverse ? edge.target : edge.source;
    const target = inverse ? edge.source : edge.target;
    const predicate = inverse ? inverse[0] : edge.predicate;
    const label = inverse ? inverse[1] : edge.label;
    const pair = [source, target].sort().join("\u0000");
    const existing = byPair.get(pair);
    if (existing === undefined) {
      byPair.set(pair, { id: `${source}->${target}`, source, target, predicate, label });
    } else if (!existing.label.split(" · ").includes(label)) {
      existing.label = `${existing.label} · ${label}`;
    }
  }
  return [...byPair.values()];
}

function compareNodes(a: ExploreGraphNode, b: ExploreGraphNode): number {
  const rank = (node: ExploreGraphNode) => {
    const index = TYPE_ORDER.indexOf(node.type);
    return index === -1 ? TYPE_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.label.localeCompare(b.label, "id", { numeric: true });
}

const RING_GAP = 170;
const NODE_SPACING = 78;

/**
 * Radial tree layout around (0, 0): each BFS level is a ring and every subtree gets an angular
 * wedge proportional to its leaf count, so children sit beside their parent. Ring radii grow
 * until neighbouring nodes on the same ring are at least NODE_SPACING apart.
 */
export function radialLayout(graph: ExploreGraph, edges: MergedEdge[]): RadialLayout {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const adjacency = new Map<string, Array<{ neighbour: string; edge: string }>>();
  for (const edge of edges) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) continue;
    adjacency.set(edge.source, [...(adjacency.get(edge.source) ?? []), { neighbour: edge.target, edge: edge.id }]);
    adjacency.set(edge.target, [...(adjacency.get(edge.target) ?? []), { neighbour: edge.source, edge: edge.id }]);
  }

  // BFS spanning tree, visiting neighbours in a stable, kind-grouped order.
  const depth = new Map<string, number>([[graph.center, 0]]);
  const children = new Map<string, string[]>();
  const treeEdges = new Set<string>();
  const queue = [graph.center];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    const neighbours = (adjacency.get(current) ?? [])
      .filter(({ neighbour }) => !depth.has(neighbour))
      .sort((a, b) => compareNodes(nodes.get(a.neighbour)!, nodes.get(b.neighbour)!));
    for (const { neighbour, edge } of neighbours) {
      if (depth.has(neighbour)) continue;
      depth.set(neighbour, (depth.get(current) ?? 0) + 1);
      children.set(current, [...(children.get(current) ?? []), neighbour]);
      treeEdges.add(edge);
      queue.push(neighbour);
    }
  }
  // Nodes the API returned without a usable edge still get a place on the outermost ring.
  const outer = Math.max(1, ...depth.values()) + 1;
  for (const node of [...graph.nodes].sort(compareNodes)) {
    if (!depth.has(node.id)) {
      depth.set(node.id, outer);
      children.set(graph.center, [...(children.get(graph.center) ?? []), node.id]);
    }
  }

  const weight = new Map<string, number>();
  const measure = (id: string): number => {
    const total = (children.get(id) ?? []).reduce((sum, child) => sum + measure(child), 0);
    const value = Math.max(1, total);
    weight.set(id, value);
    return value;
  };
  measure(graph.center);

  const angle = new Map<string, number>();
  const assign = (id: string, start: number, span: number) => {
    angle.set(id, start + span / 2);
    let cursor = start;
    for (const child of children.get(id) ?? []) {
      const share = (span * (weight.get(child) ?? 1)) / (weight.get(id) ?? 1);
      assign(child, cursor, share);
      cursor += share;
    }
  };
  assign(graph.center, -Math.PI, Math.PI * 2);

  // Radius per ring: far enough from the previous ring and wide enough for its own nodes.
  const rings = new Map<number, number[]>();
  for (const [id, level] of depth) {
    if (level > 0) rings.set(level, [...(rings.get(level) ?? []), angle.get(id) ?? 0]);
  }
  const radius = new Map<number, number>([[0, 0]]);
  for (const level of [...rings.keys()].sort((a, b) => a - b)) {
    const angles = [...(rings.get(level) ?? [])].sort((a, b) => a - b);
    let gap = Math.PI * 2;
    for (let i = 0; i < angles.length; i += 1) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2;
      if (angles.length > 1) gap = Math.min(gap, next - angles[i]);
    }
    const needed = NODE_SPACING / (2 * Math.sin(Math.min(gap, Math.PI) / 2));
    const previous = radius.get(level - 1) ?? 0;
    radius.set(level, Math.max(previous + RING_GAP, needed));
  }

  const positions = new Map<string, Point>();
  for (const [id, level] of depth) {
    const r = radius.get(level) ?? 0;
    const theta = angle.get(id) ?? 0;
    positions.set(id, level === 0 ? { x: 0, y: 0 } : { x: Math.cos(theta) * r, y: Math.sin(theta) * r });
  }
  return { positions, treeEdges };
}
