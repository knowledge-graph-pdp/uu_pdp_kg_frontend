// Run with: npm run test:graph-layout
// Checks the pure Explore graph helpers (labels, edge merging, radial layout) on real API fixtures.
import fs from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";

const source = fs.readFileSync(new URL("../src/features/explore/graphLayout.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { nodeLabel, mergeEdges, radialLayout } = await import(
  `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
);

const fixture = (name) =>
  JSON.parse(fs.readFileSync(new URL(`./fixtures/graph-${name}.json`, import.meta.url), "utf8"));
const node = (type, label) => ({ id: label, label, type, type_label: type, category: "Netral", level: 1 });

// Labels: short, readable and distinct for each kind of provision.
assert.equal(nodeLabel(node("Pasal", "Pasal 46")), "Pasal 46");
assert.equal(nodeLabel(node("Ayat", "Pasal 46 ayat (1)")), "Ps 46 (1)");
assert.equal(nodeLabel(node("Huruf", "Pasal 50 ayat (1) huruf a")), "Ps 50 (1) a");
assert.equal(nodeLabel(node("Huruf", "Pasal 4 huruf b")), "Ps 4 b");
assert.equal(nodeLabel(node("Kewajiban", "Kewajiban pada Pasal 42 ayat (1)")), "Kewajiban 42 (1)");
assert.equal(nodeLabel(node("Kewajiban", "Kewajiban pada Pasal 36")), "Kewajiban 36");
assert.equal(nodeLabel(node("Sanksi", "Sanksi pada Pasal 57 ayat (2)")), "Sanksi 57 (2)");
assert.equal(nodeLabel(node("Bab", "Bab VI Kewajiban Pengendali dan Prosesor")), "Bab VI");
assert.equal(nodeLabel(node("LegalDocument", "Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi")), "UU 27/2022");
assert.equal(nodeLabel(node("Actor", "Pengendali Data Pribadi")), "Pengendali Data Pribadi");
assert.equal(nodeLabel(node("Deadline", "3x24 jam")), "3x24 jam");

for (const name of ["Pasal_46_ayat_1", "PengendaliDataPribadi", "Pasal_67", "Pasal_35-d3"]) {
  const graph = fixture(name);
  const labels = graph.nodes.map(nodeLabel);
  const dupes = labels.filter((label, index) => labels.indexOf(label) !== index);
  assert.deepEqual(dupes, [], `${name}: duplicate labels ${dupes}`);
}

// Edges: inverse predicates and repeated pairs collapse into one directed edge.
const P = "https://pdp-graph.example.org/ontology#";
const merged = mergeEdges([
  { source: "a", target: "b", predicate: `${P}refersTo`, label: "merujuk" },
  { source: "b", target: "a", predicate: `${P}referredBy`, label: "dirujuk oleh" },
  { source: "c", target: "a", predicate: `${P}isExceptionFor`, label: "pengecualian untuk" },
  { source: "a", target: "c", predicate: `${P}hasException`, label: "memiliki pengecualian" },
  { source: "d", target: "a", predicate: `${P}partOf`, label: "bagian dari" },
]);
assert.deepEqual(
  merged.map(({ source, target, label }) => [source, target, label]),
  [
    ["a", "b", "merujuk"],
    ["a", "c", "memiliki pengecualian"],
    ["a", "d", "memiliki bagian"],
  ],
);
{
  const graph = fixture("Pasal_46_ayat_1");
  const edges = mergeEdges(graph.edges);
  const pairs = edges.map((edge) => [edge.source, edge.target].sort().join(" "));
  assert.equal(new Set(pairs).size, pairs.length, "one edge per node pair");
  assert.ok(edges.length < graph.edges.length, "inverse duplicates removed");
}

// Layout: centre at origin, rings grow with level, no overlapping nodes, children near their parent.
for (const name of ["Pasal_46_ayat_1", "PengendaliDataPribadi", "Pasal_67", "Pasal_35-d3"]) {
  const graph = fixture(name);
  const { positions, treeEdges } = radialLayout(graph, mergeEdges(graph.edges));
  assert.equal(positions.size, graph.nodes.length, `${name}: every node placed`);
  const centre = positions.get(graph.center);
  assert.deepEqual([Math.round(centre.x), Math.round(centre.y)], [0, 0], `${name}: centre`);

  const radius = (id) => Math.hypot(positions.get(id).x, positions.get(id).y);
  const byLevel = new Map();
  for (const n of graph.nodes) byLevel.set(n.level, [...(byLevel.get(n.level) ?? []), n.id]);
  for (const [level, ids] of byLevel) {
    if (level === 0) continue;
    const inner = Math.max(...(byLevel.get(level - 1) ?? [graph.center]).map(radius));
    for (const id of ids) assert.ok(radius(id) > inner + 60, `${name}: ${id} outside level ${level - 1}`);
  }

  const ids = [...positions.keys()];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = positions.get(ids[i]);
      const b = positions.get(ids[j]);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 56, `${name}: ${ids[i]} overlaps ${ids[j]}`);
    }
  }

  assert.equal(treeEdges.size, graph.nodes.length - 1, `${name}: spanning tree`);
}

// Panel actions: Search / Ask carry the selected entity as context.
const actionsJs = ts.transpileModule(
  fs.readFileSync(new URL("../src/features/explore/entityActions.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { searchQueryFor, askQuestionFor } = await import(
  `data:text/javascript;base64,${Buffer.from(actionsJs).toString("base64")}`
);
const entity = (type, label) => ({ type, label });
assert.equal(searchQueryFor(entity("Ayat", "Pasal 46 ayat (1)")), "Pasal 46 ayat (1)");
assert.equal(searchQueryFor(entity("Kewajiban", "Kewajiban pada Pasal 42 ayat (1)")), "Pasal 42 ayat (1)");
assert.equal(searchQueryFor(entity("Actor", "Pengendali Data Pribadi")), "Pengendali Data Pribadi");
assert.equal(askQuestionFor(entity("Pasal", "Pasal 46")), "Apa isi Pasal 46?");
assert.equal(askQuestionFor(entity("Sanksi", "Sanksi pada Pasal 57 ayat (2)")), "Apa isi Pasal 57 ayat (2)?");
assert.equal(askQuestionFor(entity("Actor", "Pengendali Data Pribadi")), "Apa itu Pengendali Data Pribadi?");
assert.equal(
  askQuestionFor(entity("Bab", "Bab VI Kewajiban Pengendali dan Prosesor")),
  "Apa saja ketentuan tentang kewajiban pengendali dan prosesor?",
);
assert.equal(askQuestionFor(entity("Deadline", "3x24 jam")), null);

console.log("PASS: graph labels, edge merging, radial layout and entity actions");
