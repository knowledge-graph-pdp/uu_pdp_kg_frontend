import cytoscape from "cytoscape";
import { useEffect, useRef } from "react";

import type { ExploreGraph } from "../../types";

const TYPE_COLORS: Record<string, string> = {
  Pasal: "#f97316",
  Ayat: "#fb923c",
  Huruf: "#fdba74",
  Bab: "#9a3412",
  Kewajiban: "#0f766e",
  Hak: "#2563eb",
  Larangan: "#b91c1c",
  Sanksi: "#7c2d12",
  Actor: "#7c3aed",
  DataCategory: "#0891b2",
  Deadline: "#a16207",
  Concept: "#4d7c0f",
  ConceptScheme: "#365314",
  LegalDocument: "#1c120d",
  Norm: "#475569",
  Provision: "#334155",
};

const STYLES: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      "background-color": "data(color)",
      "border-color": "#ffffff",
      "border-width": 1.5,
      width: 28,
      height: 28,
      label: "data(label)",
      color: "#3a2a21",
      "font-size": 9,
      "font-weight": 600,
      "text-valign": "bottom",
      "text-halign": "center",
      "text-margin-y": 5,
      "text-wrap": "wrap",
      "text-max-width": "96px",
      "text-background-color": "#fffaf5",
      "text-background-opacity": 0.86,
      "text-background-padding": "2px",
      "text-border-color": "#f0e7de",
      "text-border-width": 1,
      "text-border-opacity": 0.8,
      "min-zoomed-font-size": 5,
    },
  },
  {
    selector: 'node[isCenter = "yes"]',
    style: {
      width: 46,
      height: 46,
      "border-color": "#1c120d",
      "border-width": 3,
      "font-size": 11,
      "font-weight": 700,
      "z-index": 5,
    },
  },
  {
    selector: "edge",
    style: {
      width: 1.2,
      "line-color": "#d7ccc3",
      "target-arrow-color": "#b8a89b",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.65,
      "curve-style": "bezier",
      label: "data(label)",
      "font-size": 7,
      color: "#7a6a60",
      "text-rotation": "autorotate",
      "text-background-color": "#fffaf5",
      "text-background-opacity": 0.9,
      "text-background-padding": "1px",
      "min-zoomed-font-size": 4,
    },
  },
  {
    selector: "node:selected",
    style: {
      "border-color": "#1c120d",
      "border-width": 4,
    },
  },
];

interface GraphCanvasProps {
  graph: ExploreGraph;
  onSelect: (entityId: string) => void;
}

export default function GraphCanvas({ graph, onSelect }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }

    const elements: cytoscape.ElementDefinition[] = [
      ...graph.nodes.map((node) => ({
        data: {
          id: node.id,
          label: node.label,
          type: node.type,
          isCenter: node.id === graph.center ? "yes" : "no",
          color: TYPE_COLORS[node.type] ?? "#78716c",
        },
      })),
      ...graph.edges.map((edge, index) => ({
        data: {
          id: `edge-${index}`,
          source: edge.source,
          target: edge.target,
          label: edge.label,
          predicate: edge.predicate,
        },
      })),
    ];

    const cy = cytoscape({
      container,
      elements,
      style: STYLES,
      layout: {
        name: "cose",
        animate: false,
        fit: true,
        padding: 32,
        nodeRepulsion: 11000,
        idealEdgeLength: 90,
        gravity: 0.9,
        randomize: false,
        numIter: 600,
      },
      minZoom: 0.2,
      maxZoom: 3,
    });

    cy.on("tap", "node", (event) => {
      onSelectRef.current(event.target.id());
    });

    cy.on("layoutstop", () => {
      cy.fit(undefined, 28);
    });

    const observer = new ResizeObserver(() => {
      cy.resize();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      cy.destroy();
    };
  }, [graph]);

  const legend = Array.from(
    new Map(
      graph.nodes.map((node) => [
        node.type,
        node.type_label,
      ]),
    ),
  );

  return (
    <div className="explore-graph-view">
      <div
        ref={containerRef}
        className="explore-graph-canvas"
        role="img"
        aria-label={`Graf entitas UU PDP dengan ${graph.nodes.length} node dan ${graph.edges.length} relasi`}
      />
      <ul className="explore-graph-legend" aria-label="Legenda tipe entitas">
        {legend.map(([type, label]) => (
          <li key={type}>
            <span style={{ backgroundColor: TYPE_COLORS[type] ?? "#78716c" }} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
