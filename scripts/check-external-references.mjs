// Run with: npm run test:external-references
// Render the actual TSX component without adding a test runner dependency.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const source = fs.readFileSync(new URL("../src/features/explore/ExternalReferences.tsx", import.meta.url), "utf8");
let js = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
js = js.replace('"react/jsx-runtime"', JSON.stringify(pathToFileURL(require.resolve("react/jsx-runtime")).href));
const { default: Component } = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
const detail = { entity: { type: "Concept", type_label: "Konsep" } };
const render = (value) => renderToStaticMarkup(React.createElement(Component, { detail: value }));

assert.match(render(detail), /Belum ada pemetaan/);
assert.equal(render({ entity: { type: "Article", type_label: "Pasal" } }), "");
assert.match(render({ ...detail, external_references: [] }), /Belum ada pemetaan/);
const reference = {
  uri: "http://www.wikidata.org/entity/Q123", label: "Personal <data>",
  description: "External description", aliases: ["alias one", "alias two"],
  mapping_relation: "http://www.w3.org/2004/02/skos/core#closeMatch",
  mapping_reason: "Conceptual alignment", retrieved_at: "2026-12-07T00:00:00Z",
  source_url: "https://www.wikidata.org/wiki/Q123",
};
const renderReference = (overrides = {}) => render({ ...detail, external_references: [{ ...reference, ...overrides }] });
const markup = renderReference();
for (const expected of ["Personal &lt;data&gt;", "External description", "alias one, alias two", "Konsep sepadan (closeMatch)", "Conceptual alignment", "7 Desember 2026", "noopener noreferrer", "bukan dasar hukum"]) {
  assert.ok(markup.includes(expected), expected);
}
assert.match(markup, /href="https:\/\/www.wikidata.org\/wiki\/Q123"/);
assert.ok(markup.includes(`title="${reference.mapping_relation}"`));
assert.match(renderReference({ mapping_relation: "http://www.w3.org/2004/02/skos/core#relatedMatch" }), /Konsep terkait \(relatedMatch\)/);
assert.match(renderReference({ mapping_relation: "skos:closeMatch" }), /Konsep sepadan \(closeMatch\)/);
assert.match(renderReference({ mapping_relation: "custom:relation" }), /custom:relation/);
for (const source_url of [
  "javascript:alert(1)", "http://www.wikidata.org/wiki/Q123",
  "https://www.wikidata.org.evil.test/wiki/Q123", "https://evil.test",
  "https://user@www.wikidata.org/wiki/Q123", "https://www.wikidata.org:444/wiki/Q123",
  "https://www.wikidata.org/wiki/Q123?redirect=https://evil.test",
  "https://www.wikidata.org/wiki/Special:Redirect",
]) {
  assert.ok(!renderReference({ source_url }).includes("href="), source_url);
}
assert.match(renderReference({ description: null, aliases: [], retrieved_at: "unknown" }), /unknown/);
console.log("PASS: external reference rendering, compatibility, mapping labels, provenance and safe URLs");
