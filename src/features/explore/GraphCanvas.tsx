import cytoscape from "cytoscape";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ExploreGraph, ExploreGraphNode } from "../../types";

export type GraphFilter = "all" | "Kewajiban" | "Sanksi" | "Hak";

type NodeCategory = "Kewajiban" | "Sanksi" | "Hak" | "Larangan" | "Netral";

const CATEGORY_COLORS: Record<NodeCategory, string> = {
  Kewajiban: "#ff6b1a",
  Sanksi: "#e33434",
  Hak: "#4b82df",
  Larangan: "#7c3aed",
  Netral: "#9c9ca3",
};

const STYLES: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      "background-color": "data(color)",
      "border-color": "#ffffff",
      "border-width": 1.5,
      width: 36,
      height: 36,
      label: "data(shortLabel)",
      color: "#ffffff",
      "font-size": 8,
      "font-weight": 700,
      "text-valign": "center",
      "text-halign": "center",
      "min-zoomed-font-size": 6,
    },
  },
  {
    selector: "node[isCenter = 'yes']",
    style: {
      width: 56,
      height: 56,
      "border-width": 0,
      "font-size": 9,
      "z-index": 5,
    },
  },
  {
    selector: "edge",
    style: {
      width: 1,
      "line-color": "#ddd8d3",
      "curve-style": "bezier",
      opacity: 0.9,
    },
  },
  {
    selector: "edge[isCenterEdge = 'yes']",
    style: {
      width: 2.5,
      "line-color": "#ff7a2a",
      opacity: 1,
    },
  },
  {
    selector: "node:selected",
    style: {
      "border-color": "#1f1a17",
      "border-width": 3,
    },
  },
];

interface GraphCanvasProps {
  graph: ExploreGraph;
  activeFilter: GraphFilter;
  onSelect: (entityId: string) => void;
}

function shortLabel(node: ExploreGraphNode): string {
  const pasal = node.label.match(/^Pasal\s+(\d+)/i);
  if (pasal !== null) {
    return `Ps.${pasal[1]}`;
  }
  const ayat = node.label.match(/ayat\s*\((\d+)\)/i);
  if (ayat !== null) {
    return `Ay.${ayat[1]}`;
  }
  const words = node.label.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 6);
  }
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function categoryFromType(type: string): NodeCategory | null {
  if (type === "Kewajiban" || type === "Sanksi" || type === "Hak" || type === "Larangan") {
    return type;
  }
  return null;
}

function categoryFromPredicate(predicate: string, label: string): NodeCategory | null {
  const value = `${predicate} ${label}`.toLocaleLowerCase("id-ID");
  if (value.includes("obligation") || value.includes("mewajibkan")) {
    return "Kewajiban";
  }
  if (value.includes("sanction") || value.includes("sanksi")) {
    return "Sanksi";
  }
  if (value.includes("right") || value.includes("hak")) {
    return "Hak";
  }
  if (value.includes("prohibition") || value.includes("melarang")) {
    return "Larangan";
  }
  return null;
}

function buildCategories(graph: ExploreGraph): Map<string, NodeCategory> {
  const categories = new Map<string, NodeCategory>();
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));

  for (const node of graph.nodes) {
    categories.set(node.id, node.category);
  }

  for (const edge of graph.edges) {
    const predicateCategory = categoryFromPredicate(edge.predicate, edge.label);
    const sourceCategory = categoryFromType(nodes.get(edge.source)?.type ?? "");
    const targetCategory = categoryFromType(nodes.get(edge.target)?.type ?? "");
    const category = predicateCategory ?? sourceCategory ?? targetCategory;
    if (category === null) {
      continue;
    }
    if (categories.get(edge.source) === "Netral") {
      categories.set(edge.source, category);
    }
    if (categories.get(edge.target) === "Netral") {
      categories.set(edge.target, category);
    }
  }

  return categories;
}

export default function GraphCanvas({ graph, activeFilter, onSelect }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const onSelectRef = useRef(onSelect);
  const [zoom, setZoom] = useState(100);
  const categories = useMemo(() => buildCategories(graph), [graph]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }

    const visible = new Set(
      graph.nodes
        .filter((node) => {
          if (activeFilter === "all" || node.id === graph.center) {
            return true;
          }
          return categories.get(node.id) === activeFilter;
        })
        .map((node) => node.id),
    );
    const visibleNodes = graph.nodes.filter((node) => visible.has(node.id));

    const elements: cytoscape.ElementDefinition[] = [
      ...visibleNodes.map((node) => {
        const category = categories.get(node.id) ?? "Netral";
        const levelNodes = visibleNodes.filter((candidate) => candidate.level === node.level);
        const levelIndex = levelNodes.findIndex((candidate) => candidate.id === node.id);
        const angle =
          (Math.PI * 2 * levelIndex) / Math.max(levelNodes.length, 1) + node.level * 0.43;
        const hash = Array.from(node.id).reduce((total, character) => {
          return total + character.charCodeAt(0);
        }, 0);
        const radius = node.level * 180 + (hash % 31) - 15;
        return {
          data: {
            id: node.id,
            label: node.label,
            shortLabel: shortLabel(node),
            level: node.level,
            category,
            color: CATEGORY_COLORS[category],
            isCenter: node.id === graph.center ? "yes" : "no",
          },
          position: {
            x: container.clientWidth / 2 + Math.cos(angle) * radius,
            y: container.clientHeight / 2 + Math.sin(angle) * radius * 0.86,
          },
        };
      }),
      ...graph.edges
        .filter((edge) => visible.has(edge.source) && visible.has(edge.target))
        .map((edge, index) => ({
          data: {
            id: `edge-${index}`,
            source: edge.source,
            target: edge.target,
            isCenterEdge:
              edge.source === graph.center || edge.target === graph.center ? "yes" : "no",
          },
        })),
    ];

    const cy = cytoscape({
      container,
      elements,
      style: STYLES,
      layout: {
        name: "preset",
      },
      minZoom: 0.35,
      maxZoom: 2.5,
    });
    cyRef.current = cy;

    const centerNode = cy.$id(graph.center);
    centerNode.position({
      x: container.clientWidth / 2,
      y: container.clientHeight / 2,
    });

    cy.on("tap", "node", (event) => {
      onSelectRef.current(event.target.id());
    });
    cy.on("zoom", () => {
      setZoom(Math.round(cy.zoom() * 100));
    });
    cy.fit(undefined, 56);
    if (cy.zoom() > 1) {
      cy.zoom(1);
    }
    cy.center(centerNode);
    setZoom(Math.round(cy.zoom() * 100));

    const observer = new ResizeObserver(() => {
      cy.resize();
      cy.fit(undefined, 56);
      if (cy.zoom() > 1) {
        cy.zoom(1);
      }
      cy.center(centerNode);
      setZoom(Math.round(cy.zoom() * 100));
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      cyRef.current = null;
      cy.destroy();
    };
  }, [activeFilter, categories, graph]);

  function changeZoom(delta: number) {
    const cy = cyRef.current;
    if (cy === null) {
      return;
    }
    const nextZoom = Math.min(cy.maxZoom(), Math.max(cy.minZoom(), cy.zoom() + delta));
    cy.zoom({
      level: nextZoom,
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2,
      },
    });
  }

  function resetZoom() {
    const cy = cyRef.current;
    if (cy === null) {
      return;
    }
    cy.fit(undefined, 56);
    if (cy.zoom() > 1) {
      cy.zoom(1);
    }
    cy.center(cy.$id(graph.center));
  }

  function downloadGraph() {
    const cy = cyRef.current;
    if (cy === null) {
      return;
    }
    const link = document.createElement("a");
    link.download = `pdp-graph-${graph.center}.png`;
    link.href = cy.png({
      bg: "#fcfbfa",
      full: true,
      scale: 2,
    });
    link.click();
  }

  return (
    <div className="explore-graph-view">
      <div
        ref={containerRef}
        className="explore-graph-canvas"
        role="img"
        aria-label={`Graf UU PDP dengan ${graph.nodes.length} node dan ${graph.edges.length} relasi`}
      />

      <button type="button" className="explore-download" onClick={downloadGraph}>
        <span aria-hidden="true">↓</span>
        Unduh PNG
      </button>

      <div className="explore-zoom" aria-label="Kontrol perbesaran graf">
        <button type="button" aria-label="Perkecil graf" onClick={() => changeZoom(-0.15)}>
          −
        </button>
        <button type="button" className="explore-zoom-value" onClick={resetZoom}>
          {zoom}%
        </button>
        <button type="button" aria-label="Perbesar graf" onClick={() => changeZoom(0.15)}>
          +
        </button>
      </div>

      <ul className="explore-graph-legend" aria-label="Legenda kategori norma">
        {(Object.keys(CATEGORY_COLORS) as NodeCategory[]).map((category) => (
          <li key={category}>
            <span style={{ backgroundColor: CATEGORY_COLORS[category] }} />
            {category}
          </li>
        ))}
      </ul>
    </div>
  );
}
