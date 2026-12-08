import cytoscape from "cytoscape";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ExploreGraph } from "../../types";
import { mergeEdges, nodeLabel, radialLayout } from "./graphLayout";

export type GraphFilter = "all" | "Kewajiban" | "Sanksi" | "Hak" | "Larangan";

type NodeCategory = "Kewajiban" | "Sanksi" | "Hak" | "Larangan" | "Netral";

const CATEGORY_MEANING: Record<NodeCategory, string> = {
  Kewajiban: "yang wajib dilakukan",
  Hak: "hak yang dimiliki",
  Larangan: "yang dilarang",
  Sanksi: "akibat jika dilanggar",
  Netral: "keterangan lain",
};

const CATEGORY_COLORS: Record<NodeCategory, string> = {
  Kewajiban: "#ff6b1a",
  Sanksi: "#e33434",
  Hak: "#4b82df",
  Larangan: "#7c3aed",
  Netral: "#9c9ca3",
};

// Shape tells the kind of entity; colour tells the norm category.
const KIND_SHAPES: Array<{ kind: string; label: string; shape: cytoscape.Css.NodeShape; types: string[] }> = [
  { kind: "provision", label: "Pasal atau ayat", shape: "ellipse", types: ["Pasal", "Ayat", "Huruf", "Provision"] },
  { kind: "norm", label: "Isi aturannya", shape: "diamond", types: ["Kewajiban", "Hak", "Larangan", "Sanksi", "Norm"] },
  { kind: "structure", label: "Bab atau undang-undang", shape: "round-rectangle", types: ["Bab", "LegalDocument"] },
  { kind: "entity", label: "Pihak atau istilah", shape: "hexagon", types: ["Actor", "DataCategory", "Concept", "ConceptScheme"] },
  { kind: "deadline", label: "Batas waktu", shape: "round-tag", types: ["Deadline"] },
];

function kindOf(type: string) {
  return KIND_SHAPES.find((item) => item.types.includes(type)) ?? KIND_SHAPES[0];
}

// Leaves room for the toolbar above and the zoom/legend chrome below the canvas.
const FIT_PADDING = 100;
// Nodes with at least this many unseen relations get a "+N terkait" hint under their label.
const HIDDEN_BADGE_MIN = 8;
const GUIDE_SEEN_KEY = "pdp-graph-guide-seen";

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readGuideSeen(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeGuideSeen() {
  try {
    window.localStorage.setItem(GUIDE_SEEN_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); the guide then simply opens again next time.
  }
}
// Above this many edges at the centre, their labels only appear on hover.
const MAX_CENTER_EDGE_LABELS = 8;
const MAX_FIT_ZOOM = 1.15;

const STYLES: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      shape: "data(shape)" as unknown as cytoscape.Css.NodeShape,
      "background-color": "data(color)",
      "border-color": "#ffffff",
      "border-width": 2,
      width: "data(size)",
      height: "data(size)",
      label: "data(shortLabel)",
      color: "#3d3029",
      "font-size": 10,
      "font-weight": 600,
      "text-valign": "bottom",
      "text-halign": "center",
      "text-margin-y": 4,
      "text-wrap": "wrap",
      "text-max-width": "96px",
      "text-background-color": "#fcfbfa",
      "text-background-opacity": 0.85,
      "text-background-padding": "2px",
      "text-background-shape": "roundrectangle",
      "min-zoomed-font-size": 7,
      "transition-property": "opacity",
      "transition-duration": 150,
    },
  },
  {
    selector: "node[isCenter = 'yes']",
    style: {
      "border-color": "#1f1a17",
      "border-width": 3,
      "font-size": 12,
      "font-weight": 700,
      "z-index": 10,
    },
  },
  {
    selector: "edge",
    style: {
      width: 1.2,
      "line-color": "#d6cec7",
      "target-arrow-color": "#d6cec7",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.7,
      "curve-style": "straight",
      opacity: 0.85,
      label: "",
      "font-size": 9,
      color: "#7a6f68",
      "text-rotation": "autorotate",
      "text-background-color": "#fcfbfa",
      "text-background-opacity": 0.9,
      "text-background-padding": "2px",
      "transition-property": "opacity",
      "transition-duration": 150,
    },
  },
  {
    selector: "edge[tree = 'no']",
    style: {
      "line-style": "dashed",
      "line-dash-pattern": [4, 4],
      opacity: 0.45,
    },
  },
  {
    selector: "edge[centerEdge = 'yes']",
    style: {
      width: 2,
      "line-color": "#ff9a5c",
      "target-arrow-color": "#ff9a5c",
      opacity: 1,
    },
  },
  {
    selector: "edge[showLabel = 'yes']",
    style: {
      label: "data(label)",
    },
  },
  {
    selector: ".dimmed",
    style: {
      opacity: 0.14,
      "text-opacity": 0.35,
    },
  },
  {
    selector: ".faded",
    style: {
      opacity: 0.12,
      "text-opacity": 0,
    },
  },
  {
    selector: "node.highlight",
    style: {
      opacity: 1,
      "text-opacity": 1,
      "border-color": "#1f1a17",
      "z-index": 20,
    },
  },
  {
    selector: "edge.highlight",
    style: {
      width: 2.2,
      opacity: 1,
      "text-opacity": 1,
      "line-color": "#8a7a70",
      "target-arrow-color": "#8a7a70",
      "line-style": "solid",
      label: "data(label)",
      "z-index": 20,
    },
  },
];

interface GraphCanvasProps {
  graph: ExploreGraph;
  activeFilter: GraphFilter;
  onSelect: (entityId: string) => void;
}

interface HoverInfo {
  x: number;
  y: number;
  label: string;
  type: string;
  relations: number;
  hidden: number;
}

function fitGraph(cy: cytoscape.Core) {
  cy.fit(undefined, FIT_PADDING);
  if (cy.zoom() > MAX_FIT_ZOOM) {
    cy.zoom(MAX_FIT_ZOOM);
    cy.center();
  }
}

export default function GraphCanvas({ graph, activeFilter, onSelect }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const onSelectRef = useRef(onSelect);
  const [zoom, setZoom] = useState(100);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  // Open once for newcomers on roomy screens; on phones it would cover the whole graph.
  const [guideOpen, setGuideOpen] = useState(() => !readGuideSeen() && window.innerWidth > 720);
  const edges = useMemo(() => mergeEdges(graph.edges), [graph]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }
    const { positions, treeEdges } = radialLayout(graph, edges);
    const nodeIds = new Set(graph.nodes.map((node) => node.id));
    const touchesCenter = (edge: { source: string; target: string }) =>
      edge.source === graph.center || edge.target === graph.center;
    const labelCenterEdges = edges.filter(touchesCenter).length <= MAX_CENTER_EDGE_LABELS;

    const elements: cytoscape.ElementDefinition[] = [
      ...graph.nodes.map((node) => {
        const isCenter = node.id === graph.center;
        const kind = kindOf(node.type);
        return {
          data: {
            id: node.id,
            label: node.label,
            typeLabel: node.type_label,
            shortLabel:
              isCenter || (node.hidden ?? 0) < HIDDEN_BADGE_MIN
                ? isCenter
                  ? node.label
                  : nodeLabel(node)
                : `${nodeLabel(node)}\n+${node.hidden} terkait`,
            hidden: node.hidden ?? 0,
            category: node.category,
            color: CATEGORY_COLORS[node.category] ?? CATEGORY_COLORS.Netral,
            shape: kind.shape,
            size: isCenter ? 52 : node.type === "Huruf" ? 22 : 30,
            isCenter: isCenter ? "yes" : "no",
          },
          position: positions.get(node.id) ?? { x: 0, y: 0 },
        };
      }),
      ...edges
        .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
        .map((edge) => ({
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.label,
            tree: treeEdges.has(edge.id) ? "yes" : "no",
            centerEdge: touchesCenter(edge) ? "yes" : "no",
            showLabel: touchesCenter(edge) && labelCenterEdges ? "yes" : "no",
          },
        })),
    ];

    const cy = cytoscape({
      container,
      elements,
      style: STYLES,
      layout: { name: "preset" },
      minZoom: 0.2,
      maxZoom: 3,
      wheelSensitivity: 0.3,
      autoungrabify: false,
    });
    cyRef.current = cy;

    cy.on("tap", "node", (event) => {
      // Following a link means the guide did its job; keep it out of the way from now on.
      writeGuideSeen();
      onSelectRef.current(event.target.id());
    });
    cy.on("mouseover", "node", (event) => {
      const node = event.target as cytoscape.NodeSingular;
      const neighbourhood = node.closedNeighborhood();
      cy.elements().not(neighbourhood).addClass("faded");
      neighbourhood.addClass("highlight");
      container.style.cursor = "pointer";
      const point = node.renderedPosition();
      setHover({
        x: point.x,
        y: point.y - node.renderedOuterHeight() / 2,
        label: node.data("label") as string,
        type: node.data("typeLabel") as string,
        relations: node.connectedEdges().length,
        hidden: node.data("hidden") as number,
      });
    });
    cy.on("mouseout", "node", () => {
      cy.elements().removeClass("faded highlight");
      container.style.cursor = "";
      setHover(null);
    });
    cy.on("pan zoom drag", () => setHover(null));
    // Cytoscape sends no mouseout when the pointer leaves the canvas onto an overlay (guide, toolbar),
    // which would leave the tooltip and the dimmed graph stuck.
    const clearHover = () => {
      cy.elements().removeClass("faded highlight");
      container.style.cursor = "";
      setHover(null);
    };
    container.addEventListener("mouseleave", clearHover);
    cy.on("zoom", () => {
      setZoom(Math.round(cy.zoom() * 100));
    });

    fitGraph(cy);
    setZoom(Math.round(cy.zoom() * 100));

    // Entrance: nodes bloom out from the centre to their place, then the centre keeps a soft pulse.
    const center = cy.$id(graph.center);
    let alive = true;
    if (!prefersReducedMotion()) {
      const origin = center.position();
      cy.batch(() => {
        cy.nodes().not(center).forEach((node) => {
          // "target" is reserved by Cytoscape (edge endpoint), so the final spot is kept as "home".
          node.data("home", { ...node.position() });
          node.position({ ...origin });
          node.style("opacity", 0);
        });
        cy.edges().style("opacity", 0);
      });
      cy.nodes().not(center).forEach((node, index) => {
        node
          .delay(Math.min(index * 12, 260))
          .animate(
            { position: node.data("home") as cytoscape.Position, style: { opacity: 1 } },
            { duration: 520, easing: "ease-out-cubic" },
          );
      });
      cy.edges().delay(300).animate({ style: { opacity: 0.85 } }, { duration: 420 });
      window.setTimeout(() => {
        if (alive) cy.edges().removeStyle("opacity");
      }, 900);
      const pulse = (grow: boolean) => {
        if (!alive || cy.destroyed()) return;
        center.animate(
          { style: { "border-width": grow ? 7 : 3, "border-color": grow ? "#ffb27a" : "#1f1a17" } },
          { duration: 1100, easing: "ease-in-out-sine", complete: () => pulse(!grow) },
        );
      };
      window.setTimeout(() => pulse(true), 700);
    }

    let lastSize = `${container.clientWidth}x${container.clientHeight}`;
    const observer = new ResizeObserver(() => {
      const size = `${container.clientWidth}x${container.clientHeight}`;
      if (size === lastSize) {
        return;
      }
      lastSize = size;
      cy.resize();
      fitGraph(cy);
      setZoom(Math.round(cy.zoom() * 100));
    });
    observer.observe(container);

    return () => {
      alive = false;
      container.removeEventListener("mouseleave", clearHover);
      observer.disconnect();
      cyRef.current = null;
      cy.destroy();
    };
  }, [edges, graph]);

  // Filtering dims non-matching nodes instead of rebuilding, so the layout stays put.
  useEffect(() => {
    const cy = cyRef.current;
    if (cy === null) {
      return;
    }
    cy.batch(() => {
      cy.elements().removeClass("dimmed");
      if (activeFilter === "all") {
        return;
      }
      const keep = cy.nodes().filter(
        (node) => node.data("category") === activeFilter || node.data("isCenter") === "yes",
      );
      cy.nodes().not(keep).addClass("dimmed");
      cy.edges()
        .filter((edge) => !keep.contains(edge.source()) || !keep.contains(edge.target()))
        .addClass("dimmed");
    });
  }, [activeFilter, edges, graph]);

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
    if (cy !== null) {
      fitGraph(cy);
    }
  }

  function downloadGraph() {
    const cy = cyRef.current;
    if (cy === null) {
      return;
    }
    const link = document.createElement("a");
    link.download = `pdp-graph-${graph.center.split(/[/#]/).pop() ?? "graf"}.png`;
    link.href = cy.png({
      bg: "#fcfbfa",
      full: true,
      scale: 2,
    });
    link.click();
  }

  const filterMatches =
    activeFilter === "all" ||
    graph.nodes.some((node) => node.id !== graph.center && node.category === activeFilter);
  const usedKinds = KIND_SHAPES.filter((item) => graph.nodes.some((node) => item.types.includes(node.type)));
  const usedCategories = (Object.keys(CATEGORY_COLORS) as NodeCategory[]).filter((category) =>
    graph.nodes.some((node) => node.category === category),
  );

  return (
    <div className="explore-graph-view">
      <div
        ref={containerRef}
        className="explore-graph-canvas"
        role="img"
        aria-label={`Graf UU PDP dengan ${graph.nodes.length} node dan ${edges.length} relasi`}
      />

      {hover !== null && (
        <div className="explore-graph-tooltip" style={{ left: hover.x, top: hover.y }} role="tooltip">
          <span>{hover.type}</span>
          <strong>{hover.label}</strong>
          <small>
            {hover.relations} hubungan terlihat
            {hover.hidden > 0 ? ` · ${hover.hidden} lainnya` : ""} · klik untuk membuka
          </small>
        </div>
      )}

      {filterMatches && (graph.truncated ?? 0) > 0 && (
        <p className="explore-filter-empty explore-truncated" role="status">
          Graf dibatasi agar tetap terbaca: {graph.truncated} hubungan lain tidak ditampilkan.
        </p>
      )}

      {!filterMatches && (
        <p className="explore-filter-empty" role="status">
          Tidak ada node {activeFilter} pada graf ini. Pilih "Semua" atau tambah kedalaman.
        </p>
      )}

      <button type="button" className="explore-download" onClick={downloadGraph}>
        <span aria-hidden="true">↓</span>
        Unduh PNG
      </button>

      <div className="explore-zoom" aria-label="Kontrol perbesaran graf">
        <button type="button" aria-label="Perkecil graf" onClick={() => changeZoom(-0.15)}>
          −
        </button>
        <button type="button" className="explore-zoom-value" title="Paskan graf ke layar" onClick={resetZoom}>
          {zoom}%
        </button>
        <button type="button" aria-label="Perbesar graf" onClick={() => changeZoom(0.15)}>
          +
        </button>
      </div>

      <section
        className={guideOpen ? "explore-guide explore-guide-open" : "explore-guide"}
        aria-label="Cara membaca graf"
      >
        <button
          type="button"
          className="explore-guide-toggle"
          aria-expanded={guideOpen}
          onClick={() => {
            setGuideOpen((open) => !open);
            writeGuideSeen();
          }}
        >
          <span aria-hidden="true">?</span>
          Cara membaca graf
          <i aria-hidden="true">{guideOpen ? "▾" : "▴"}</i>
        </button>
        {guideOpen && (
          <div className="explore-guide-body">
            <p>
              <strong>Lingkaran besar bergaris</strong> adalah yang sedang kamu lihat. Garis menunjukkan hubungan,
              panah menunjukkan arahnya.
            </p>
            <h4>Warna = jenis aturan</h4>
            <ul>
              {usedCategories.map((category) => (
                <li key={category}>
                  <span className="explore-guide-dot" style={{ backgroundColor: CATEGORY_COLORS[category] }} />
                  <b>{category}</b> {CATEGORY_MEANING[category]}
                </li>
              ))}
            </ul>
            <h4>Bentuk = jenis isi</h4>
            <ul>
              {usedKinds.map((item) => (
                <li key={item.kind}>
                  <span className={`explore-legend-shape explore-legend-${item.kind}`} />
                  {item.label}
                </li>
              ))}
            </ul>
            <p className="explore-guide-tip">
              Arahkan kursor ke titik untuk nama lengkap. Klik titik untuk pindah ke sana. Tulisan
              <b> +N terkait</b> berarti masih ada hubungan lain yang bisa dibuka.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
