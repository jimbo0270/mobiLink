// Finds a ship's outline from the names the game reports, and reads the outline's path.
// The game's name formats (vehicle.state.name, class_name) are not documented yet, so matching is forgiving,
// and config.json "outlines.overrides" can map any reported name to a sheet variant or an outline.
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../tools/svgpath");

const ROMAN = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6" };
// Manufacturer codes and words the game may put in front of a ship name.
const PREFIXES = ["aegs", "aegis", "anvl", "anvil", "argo", "banu", "cnou", "consolidated", "crus", "crusader", "drak", "drake",
  "espr", "esperia", "gama", "gatac", "grin", "greycat", "krig", "kruger", "misc", "mrai", "mirai", "orig", "origin",
  "rsi", "roberts", "tmbl", "tumbril", "vncl", "xian", "aopoa", "xnaa", "grey"];

// "Hyūn" -> "hyun", "F7A_Hornet_Mk2" -> "f7a hornet mk 2", "Mk II" -> "mk 2"
function normalize(s) {
  let t = String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  t = t.replace(/[^a-z0-9]+/g, " ").replace(/\bmk(\d)/g, "mk $1").trim();
  t = t.replace(/\bmk (i{1,3}|iv|v|vi)\b/g, (_, r) => "mk " + ROMAN[r]);
  return t.replace(/\s+/g, " ");
}
// Manufacturer names of more than one word, already normalized.
const MAKERS = /^(?:consolidated outland|c o|roberts space industries|grey s market|aegis dynamics|anvil aerospace|drake interplanetary|origin jumpworks|crusader industries|argo astronautics|kruger intergalactic|gatac manufacture|tumbril land systems|greycat industrial) (?=.)/;
const tokenKey = (n) => n.split(" ").sort().join(" ");

function createShipFinder(ships, overrides = {}) {
  const byVariant = new Map(), byOutline = new Map(), byTokens = new Map();
  for (const s of ships) {
    const n = normalize(s.variant);
    byVariant.set(n, s);
    if (!byTokens.has(tokenKey(n))) byTokens.set(tokenKey(n), s);
    const o = normalize(s.outline);
    if (!byOutline.has(o)) byOutline.set(o, { variant: s.outline, outline: s.outline, manufacturer: s.manufacturer });
  }
  const over = new Map(Object.entries(overrides).map(([k, v]) => [normalize(k), v]));

  function lookup(n) {
    return byVariant.get(n) || byOutline.get(n) || byTokens.get(tokenKey(n)) || null;
  }
  function stripPrefix(n) {
    if (MAKERS.test(n)) return n.replace(MAKERS, "");
    const words = n.split(" ");
    return words.length > 1 && PREFIXES.includes(words[0]) ? words.slice(1).join(" ") : null;
  }

  // Returns {variant, outline, manufacturer, matchedBy} or null.
  return function find(...names) {
    for (const raw of names) {
      const n = normalize(raw);
      if (!n) continue;
      if (over.has(n)) {
        const hit = lookup(normalize(over.get(n)));
        if (hit) return { ...hit, matchedBy: "override" };
      }
      let hit = lookup(n);
      if (hit) return { ...hit, matchedBy: "name" };
      // Strip one or two leading manufacturer words: "RSI Zeus CL", "ANVL_Hornet_F7A_Mk2".
      let m = stripPrefix(n);
      if (m) {
        hit = lookup(m) || (stripPrefix(m) && lookup(stripPrefix(m)));
        if (hit) return { ...hit, matchedBy: "name without manufacturer" };
      }
    }
    return null;
  };
}

// Reads the cleaned outline file (name matched ignoring case). Returns {d, box} or null.
function readOutline(dir, name) {
  let files;
  try { files = fs.readdirSync(dir); } catch { return null; }
  const want = (name + ".svg").toLowerCase();
  const file = files.find((f) => f.toLowerCase() === want);
  if (!file) return null;
  const d = (fs.readFileSync(path.join(dir, file), "utf8").match(/<path[^>]*\sd="([^"]+)"/) || [])[1];
  if (!d) return null;
  const box = P.bbox(P.toAbsolute(P.parse(d)));
  const r = (v) => Math.round(v * 100) / 100;
  return { d, box: { x: r(box.x), y: r(box.y), w: r(box.w), h: r(box.h) } };
}

module.exports = { normalize, createShipFinder, readOutline };
