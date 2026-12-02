import { useMemo, useState } from "react";

import type { ExploreEdge, ExploreNode, ExploreNodeType } from "../../types";

interface GraphCanvasProps {
  nodes: ExploreNode[];
  edges: ExploreEdge[];
  focusId: string;
  onOpen: (provisionId: string) => void;
}

const WIDTH = 560;
const HEIGHT = 480;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const RINGS = [0, 118, 205];

const TYPE_ORDER: ExploreNodeType[] = ["pasal", "ayat", "huruf", "norm", "sanksi", "actor", "concept", "bab"];

export const RELATION_LABELS: Record<string, string> = {
  hasPart: "Bagian",
  refersTo: "Merujuk",
  sanctionedBy: "Sanksi",
  hasException: "Pengecualian",
  establishesNorm: "Norma",
  appliesTo: "Aktor",
};

const NODE_LEGEND: { type: ExploreNodeType; label: string }[] = [
  { type: "focus", label: "Ketentuan ini" },
  { type: "ayat", label: "Pasal / ayat" },
  { type: "norm", label: "Norma" },
  { type: "sanksi", label: "Sanksi" },
  { type: "actor", label: "Aktor" },
];

interface Point {
  x: number;
  y: number;
}

function layout(nodes: ExploreNode[], edges: ExploreEdge[], focusId: string): Map<string, Point> {
  const neighbors = new Map<string, Set<string>>();
  for (const node of nodes) neighbors.set(node.id, new Set());
  for (const edge of edges) {
    neighbors.get(edge.source)?.add(edge.target);
    neighbors.get(edge.target)?.add(edge.source);
  }
  const depth = new Map<string, number>([[focusId, 0]]);
  const queue = [focusId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const next of neighbors.get(current) ?? []) {
      if (!depth.has(next)) {
        depth.set(next, (depth.get(current) ?? 0) + 1);
        queue.push(next);
      }
    }
  }
  const typeRank = (node: ExploreNode) => TYPE_ORDER.indexOf(node.type);
  const positions = new Map<string, Point>([[focusId, { x: CX, y: CY }]]);
  const angles = new Map<string, number>();

  const ring1 = nodes
    .filter((node) => (depth.get(node.id) ?? 2) === 1)
    .sort((a, b) => typeRank(a) - typeRank(b) || a.label.localeCompare(b.label, "id", { numeric: true }));
  const outer = nodes.filter((node) => node.id !== focusId && (depth.get(node.id) ?? 2) !== 1);
  // Tanpa cincin luar, cincin pertama dilebarkan agar kanvas terisi.
  const inner = outer.length === 0 ? RINGS[2] - 15 : RINGS[1];
  ring1.forEach((node, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(ring1.length, 1)) * Math.PI * 2;
    angles.set(node.id, angle);
    positions.set(node.id, { x: CX + inner * Math.cos(angle), y: CY + inner * Math.sin(angle) });
  });

  const anchored = outer
    .map((node) => {
      const parents = [...(neighbors.get(node.id) ?? [])].filter((id) => angles.has(id));
      const base = parents.length > 0 ? (angles.get(parents[0]) as number) : Math.PI / 2;
      return { node, base };
    })
    .sort((a, b) => a.base - b.base);
  if (anchored.length > 8) {
    // Terlalu banyak untuk digantung per induk: sebar merata.
    anchored.forEach(({ node }, index) => {
      const angle = (index / anchored.length) * Math.PI * 2 - Math.PI / 2;
      positions.set(node.id, { x: CX + RINGS[2] * Math.cos(angle), y: CY + RINGS[2] * Math.sin(angle) });
    });
  } else {
    const groups = new Map<number, ExploreNode[]>();
    for (const { node, base } of anchored) {
      groups.set(base, [...(groups.get(base) ?? []), node]);
    }
    for (const [base, members] of groups) {
      members.forEach((node, index) => {
        const angle = base + (index - (members.length - 1) / 2) * 0.34;
        positions.set(node.id, { x: CX + RINGS[2] * Math.cos(angle), y: CY + RINGS[2] * Math.sin(angle) });
      });
    }
  }
  return positions;
}

const PAD_X = 60;
const PAD_Y = 40;
const MIN_W = 340;
const MIN_H = 260;

/** Potong ruang kosong di sekitar graf agar simpul tampil sebesar mungkin. */
function fitViewBox(points: Point[]): string {
  if (points.length === 0) return `0 0 ${WIDTH} ${HEIGHT}`;
  let minX = Math.min(...points.map((p) => p.x)) - PAD_X;
  let maxX = Math.max(...points.map((p) => p.x)) + PAD_X;
  let minY = Math.min(...points.map((p) => p.y)) - PAD_Y;
  let maxY = Math.max(...points.map((p) => p.y)) + PAD_Y + 14;
  if (maxX - minX < MIN_W) {
    const grow = (MIN_W - (maxX - minX)) / 2;
    minX -= grow;
    maxX += grow;
  }
  if (maxY - minY < MIN_H) {
    const grow = (MIN_H - (maxY - minY)) / 2;
    minY -= grow;
    maxY += grow;
  }
  return `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;
}

function truncate(text: string, max = 16): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export default function GraphCanvas({ nodes, edges, focusId, onOpen }: GraphCanvasProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const positions = useMemo(() => layout(nodes, edges, focusId), [nodes, edges, focusId]);
  const viewBox = useMemo(() => fitViewBox([...positions.values()]), [positions]);
  const active = hovered ?? focusId;

  return (
    <figure className="graph-figure">
      <svg viewBox={viewBox} className="graph-canvas" role="img" aria-label="Graf keterhubungan ketentuan">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" className="graph-arrow" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const from = positions.get(edge.source);
          const to = positions.get(edge.target);
          if (from === undefined || to === undefined) return null;
          const lit = edge.source === active || edge.target === active;
          return (
            <line
              key={`${edge.source}-${edge.relation}-${edge.target}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              markerEnd="url(#arrow)"
              className={`graph-edge rel-${edge.relation}${lit ? " graph-edge-lit" : ""}`}
            >
              <title>{RELATION_LABELS[edge.relation] ?? edge.relation}</title>
            </line>
          );
        })}
        {nodes.map((node) => {
          const point = positions.get(node.id);
          if (point === undefined) return null;
          const clickable = node.provision_id !== null && node.id !== focusId;
          const radius = node.type === "focus" ? 22 : node.type === "actor" ? 9 : 13;
          return (
            <g
              key={node.id}
              className={`graph-node node-${node.type}${clickable ? " graph-node-link" : ""}`}
              transform={`translate(${point.x} ${point.y})`}
              tabIndex={clickable ? 0 : -1}
              role={clickable ? "link" : undefined}
              aria-label={clickable ? `Buka ${node.label}` : node.label}
              onMouseEnter={() => setHovered(node.id)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(node.id)}
              onBlur={() => setHovered(null)}
              onClick={() => clickable && onOpen(node.provision_id as string)}
              onKeyDown={(event) => {
                if (clickable && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  onOpen(node.provision_id as string);
                }
              }}
            >
              <title>{node.label}</title>
              <circle r={radius} />
              <text y={radius + 13} textAnchor="middle">
                {truncate(node.label, node.type === "actor" ? 20 : node.type === "norm" || node.type === "sanksi" ? 18 : 14)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="graph-legend">
        {NODE_LEGEND.map((item) => (
          <span key={item.type} className="legend-item">
            <i className={`legend-dot node-${item.type}`} />
            {item.label}
          </span>
        ))}
        <span className="legend-item">
          <i className="legend-line rel-refersTo" />
          Rujukan
        </span>
        <span className="legend-item">
          <i className="legend-line rel-sanctionedBy" />
          Sanksi
        </span>
        <span className="legend-item">
          <i className="legend-line rel-hasException" />
          Pengecualian
        </span>
      </figcaption>
    </figure>
  );
}
