// Builds data/outlines.json from the ship spreadsheet: which outline (and manufacturer) each ship variant uses.
//
//   node tools/build-outline-map.js [spreadsheet] [outline folder]
//
// Defaults: "../Ship Variants and Manufacturers.xlsx", sheet "Ship Lookup", columns
// Primary Ship (= outline file name without .svg), Ship Variant, Manufacturer; outlines in ../Outlines-clean.
// Outline names are matched to files ignoring case, and the file's own spelling is stored.
"use strict";
const fs = require("fs");
const path = require("path");
const { readSheet } = require("./xlsx");

const SHEET = "Ship Lookup";
const HEADERS = ["Primary Ship", "Ship Variant", "Manufacturer"];

function buildMap(rows, outlineFiles) {
  const head = (rows[0] || []).map((h) => String(h).trim());
  const col = HEADERS.map((h) => head.findIndex((x) => x.toLowerCase() === h.toLowerCase()));
  col.forEach((c, i) => { if (c < 0) throw new Error(`Column "${HEADERS[i]}" not found in the first row of "${SHEET}"`); });

  const byLower = new Map(outlineFiles.map((f) => [f.replace(/\.svg$/i, "").toLowerCase(), f.replace(/\.svg$/i, "")]));
  const ships = [], problems = [], seen = new Map(), used = new Set();
  rows.slice(1).forEach((r, i) => {
    const [outline, variant, manufacturer] = col.map((c) => String(r[c] ?? "").trim());
    if (!outline && !variant && !manufacturer) return;
    const where = `row ${i + 2}`;
    if (!variant) { problems.push(`${where}: no ship variant`); return; }
    if (!outline) { problems.push(`${where} (${variant}): no primary ship (outline)`); return; }
    const file = byLower.get(outline.toLowerCase());
    if (!file) problems.push(`${where} (${variant}): no outline file "${outline}.svg"`);
    if (!manufacturer) problems.push(`${where} (${variant}): no manufacturer`);
    const key = variant.toLowerCase();
    if (seen.has(key)) { problems.push(`${where}: "${variant}" is listed twice (also ${seen.get(key)})`); return; }
    seen.set(key, where);
    if (file) used.add(file);
    ships.push({ variant, outline: file || outline, manufacturer });
  });
  const unused = [...byLower.values()].filter((f) => !used.has(f));
  return { ships, problems, unused };
}

if (require.main === module) {
  const root = path.join(__dirname, "..", "..");
  const xlsx = path.resolve(process.argv[2] || path.join(root, "Ship Variants and Manufacturers.xlsx"));
  const dir = path.resolve(process.argv[3] || path.join(root, "Outlines-clean"));
  const out = path.join(__dirname, "..", "data", "outlines.json");

  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".svg") && !f.startsWith("._"));
  const r = buildMap(readSheet(xlsx, SHEET), files);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ source: path.basename(xlsx), ships: r.ships }, null, 1) + "\n");

  console.log(`Read ${r.ships.length} ship variants using ${new Set(r.ships.map((s) => s.outline)).size} outlines from ${xlsx}`);
  console.log(`Wrote ${out}`);
  console.log(`\nProblems (${r.problems.length}):`);
  r.problems.forEach((p) => console.log("  " + p));
  console.log(`\nOutlines no ship uses (${r.unused.length}): ${r.unused.join(", ") || "none"}`);
}

module.exports = { buildMap };
