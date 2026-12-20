// Tidies the ship outlines for the hull gauge.
//
//   node tools/clean-outlines.js [source folder] [output folder] [--no-fit] [--margin=15]
//
// Defaults: reads ../Outlines, writes ../Outlines-clean, and the same for the Ground subfolder (ground vehicles,
// side views). The source files are never changed.
// For each SVG it keeps only the visible, dark-filled shapes (the hull), drops white shapes
// (cut-outs, frames and details), hidden layers, lines and rects, and merges what's left into one path
// in a 400 x 400 viewBox with no fills, strokes, styles or comments.
// Every ship is scaled to the same size: it fills the box, with the margin on every side (decided 2026-12-12).
// --no-fit keeps each ship at the size it was drawn.
// It writes preview.html next to the output, showing each original beside its cleaned copy.
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("./svgpath");

const BOX = 400;

// ---- Tiny XML reader (enough for Illustrator SVG exports) ----
function parseXml(src) {
  const root = { tag: "#root", attrs: {}, kids: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[\s\S]*?>|<\/\s*([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    const top = stack[stack.length - 1];
    if (m[2]) {
      if (top.tag !== m[2]) throw new Error(`Closing </${m[2]}> does not match <${top.tag}>`);
      stack.pop();
    } else if (m[3]) {
      const attrs = {};
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = a[2] !== undefined ? a[2] : a[3];
      const el = { tag: m[3], attrs, kids: [] };
      top.kids.push(el);
      if (!m[5]) stack.push(el);
    } else if (m[6] !== undefined || m[1] !== undefined) {
      top.kids.push({ tag: "#text", text: m[1] !== undefined ? m[1] : m[6] });
    }
  }
  if (stack.length !== 1) throw new Error(`<${stack[stack.length - 1].tag}> is never closed`);
  return root;
}

// ---- Styles: <style> class rules, style="" and presentation attributes ----
function parseDecls(s) {
  const out = {};
  for (const d of String(s || "").split(";")) {
    const i = d.indexOf(":");
    if (i > 0) out[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim().toLowerCase();
  }
  return out;
}
function classRules(root) {
  const rules = {};
  const walk = (el) => {
    if (el.tag === "style") {
      const css = el.kids.map((k) => k.text || "").join("");
      for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        for (const sel of m[1].split(",")) {
          const s = sel.trim();
          if (/^\.[\w-]+$/.test(s)) rules[s.slice(1)] = { ...rules[s.slice(1)], ...parseDecls(m[2]) };
        }
      }
    }
    (el.kids || []).forEach(walk);
  };
  walk(root);
  return rules;
}
function ownStyle(el, rules) {
  const st = {};
  for (const k of ["fill", "display", "visibility", "opacity", "fill-opacity", "stroke"]) if (el.attrs[k] !== undefined) st[k] = el.attrs[k].toLowerCase();
  for (const c of String(el.attrs.class || "").split(/\s+/)) if (rules[c]) Object.assign(st, rules[c]);
  Object.assign(st, parseDecls(el.attrs.style));
  return st;
}

function isWhite(fill) {
  if (!fill) return false;
  const f = fill.replace(/\s/g, "");
  if (f === "white" || f === "#fff" || f === "#ffffff") return true;
  const rgb = f.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
  if (rgb) return +rgb[1] > 240 && +rgb[2] > 240 && +rgb[3] > 240;
  const hex = f.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
  return !!hex && parseInt(hex[1], 16) > 240 && parseInt(hex[2], 16) > 240 && parseInt(hex[3], 16) > 240;
}

// ---- One file ----
const SHAPES = new Set(["path", "polygon", "polyline", "rect", "line", "circle", "ellipse"]);
const SKIP = new Set(["defs", "style", "title", "desc", "metadata", "clipPath", "mask", "symbol", "pattern", "linearGradient", "radialGradient"]);

function cleanSvg(src, opts = {}) {
  const root = parseXml(src);
  const svg = root.kids.find((k) => k.tag === "svg");
  if (!svg) throw new Error("No <svg> element");
  const vb = String(svg.attrs.viewBox || "").trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb[0] !== 0 || vb[1] !== 0 || vb[2] !== BOX || vb[3] !== BOX) throw new Error(`viewBox is "${svg.attrs.viewBox || "missing"}", not "0 0 ${BOX} ${BOX}"`);

  const rules = classRules(root);
  let notes, parts;

  // showHidden: second try, for files whose only shapes sit in a hidden layer.
  const walk = (el, inherited, showHidden) => {
    if (el.tag === "#text" || SKIP.has(el.tag)) return;
    const own = ownStyle(el, rules);
    if (own.display === "none" || own.visibility === "hidden" || own.opacity === "0") {
      if (!showHidden) { notes.hidden += countShapes(el); return; }
      delete own.display; delete own.visibility; delete own.opacity;
    }
    const st = { ...inherited, ...own };
    if (el.attrs.transform) throw new Error(`<${el.tag}> has a transform, which this script doesn't handle`);
    if (SHAPES.has(el.tag)) {
      if (el.tag === "line" || el.tag === "polyline") { notes.line++; return; }
      if (el.tag === "rect") { notes.rect++; return; }
      if (el.tag === "circle" || el.tag === "ellipse") { notes.other++; return; }
      if (st.fill === "none" || st["fill-opacity"] === "0") { notes.other++; return; }
      if (isWhite(st.fill)) { notes.white++; return; }
      const segs = el.tag === "path" ? P.toAbsolute(P.parse(el.attrs.d || "")) : P.fromPoints(el.attrs.points || "", true);
      if (segs.length) { parts.push(segs); notes.kept++; }
      return;
    }
    (el.kids || []).forEach((k) => walk(k, { fill: st.fill }, showHidden));
  };
  for (const showHidden of [false, true]) {
    notes = { hidden: 0, white: 0, rect: 0, line: 0, other: 0, kept: 0, usedHidden: showHidden };
    parts = [];
    svg.kids.forEach((k) => walk(k, {}, showHidden));
    if (parts.length) break;
  }
  if (!parts.length) throw new Error("No hull shape found, even in hidden layers");

  let abs = parts.flat();
  let box = P.bbox(abs);
  const margin = opts.margin ?? 15;
  if (opts.fit) {
    const s = (BOX - 2 * margin) / Math.max(box.w, box.h);
    abs = P.transform(abs, s, (BOX - box.w * s) / 2 - box.x * s, (BOX - box.h * s) / 2 - box.y * s);
    box = P.bbox(abs);
  }
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}"><path d="${P.stringify(abs)}"/></svg>\n`;
  return { svg: out, notes, box };
}

function countShapes(el) {
  if (SHAPES.has(el.tag)) return 1;
  return (el.kids || []).reduce((n, k) => n + countShapes(k), 0);
}

// ---- Whole folder ----
function run(srcDir, outDir, opts) {
  const files = fs.readdirSync(srcDir)
    .filter((f) => f.toLowerCase().endsWith(".svg") && !f.startsWith("._"))
    .sort((a, b) => a.localeCompare(b));
  fs.mkdirSync(outDir, { recursive: true });
  const done = [], failed = [], tight = [];
  for (const f of files) {
    try {
      const r = cleanSvg(fs.readFileSync(path.join(srcDir, f), "utf8"), opts);
      fs.writeFileSync(path.join(outDir, f), r.svg);
      const b = r.box, m = Math.min(b.x, b.y, BOX - b.x - b.w, BOX - b.y - b.h);
      done.push({ f, ...r });
      if (m < 10) tight.push(`${f}: ${m < 0 ? "goes outside the box" : `only ${m.toFixed(1)} px from the edge`}`);
    } catch (e) {
      failed.push(`${f}: ${e.message}`);
    }
  }
  fs.writeFileSync(path.join(outDir, "preview.html"), previewHtml(srcDir, outDir, done));
  return { files, done, failed, tight };
}

function previewHtml(srcDir, outDir, done) {
  const rel = path.relative(outDir, srcDir).split(path.sep).join("/");
  const enc = (f) => encodeURIComponent(f);
  const cards = done.map(({ f, notes }) => {
    const changed = notes.usedHidden ? "nothing visible: used hidden layer" : ["hidden", "white", "rect", "line", "other"].filter((k) => notes[k]).map((k) => `${notes[k]} ${k}`).join(", ");
    return `<figure${changed ? ' class="chg"' : ""}><div><img src="${rel}/${enc(f)}"><span class="ship" style="--u:url('${enc(f)}')"></span></div><figcaption>${f.replace(/\.svg$/i, "")}${changed ? `<br><small>${notes.usedHidden ? "" : "removed "}${changed}</small>` : ""}</figcaption></figure>`;
  }).join("\n");
  return `<!DOCTYPE html><meta charset="utf-8"><title>Cleaned outlines</title>
<style>body{background:#04070b;color:#d8e4ee;font:14px Segoe UI,sans-serif;margin:16px}
p{color:#6f8396}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
figure{margin:0;background:#0d141d;border:2px solid #22303f;border-radius:6px;padding:6px}figure.chg{border-color:#f2b441}
figure div{display:grid;grid-template-columns:1fr 1fr;gap:4px}img,.ship{width:100%;aspect-ratio:1;background:#fff}
.ship{display:block;background:#4fd1e8;-webkit-mask:var(--u) center/contain no-repeat;mask:var(--u) center/contain no-repeat;outline:1px solid #22303f}
figcaption{text-align:center;margin-top:4px}small{color:#f2b441}</style>
<h1>Cleaned outlines</h1><p>Left: original. Right: cleaned copy, as the hull gauge will see it. Amber border: shapes were removed.</p>
<main>${cards}</main>`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const pos = args.filter((a) => !a.startsWith("--"));
  const root = path.join(__dirname, "..", "..");
  const src = path.resolve(pos[0] || path.join(root, "Outlines"));
  const out = path.resolve(pos[1] || path.join(root, "Outlines-clean"));
  if (src === out) { console.error("The output folder must be different from the source folder."); process.exit(1); }
  const mArg = args.find((a) => a.startsWith("--margin="));
  const opts = { fit: !args.includes("--no-fit"), margin: mArg ? Number(mArg.split("=")[1]) : 15 };

  report(run(src, out, opts), src, out, opts);
  // Ground vehicles (side views) live in a Ground folder inside the outline folder, and get the same treatment.
  const gSrc = path.join(src, "Ground");
  if (!pos[0] && fs.existsSync(gSrc)) {
    console.log("\n==== Ground vehicles ====");
    report(run(gSrc, path.join(out, "Ground"), opts), gSrc, path.join(out, "Ground"), opts);
  }
}

function report(r, src, out, opts) {
  const changed = r.done.filter((d) => !d.notes.usedHidden && ["hidden", "white", "rect", "line", "other"].some((k) => d.notes[k]));
  console.log(`Read ${r.files.length} outlines from ${src}`);
  console.log(`Wrote ${r.done.length} cleaned copies to ${out}${opts.fit ? ` (fitted, ${opts.margin} px margin)` : " (not resized)"}`);
  console.log(`\nShapes removed or changed (${changed.length + r.done.filter((d) => d.notes.usedHidden).length} files):`);
  for (const d of r.done.filter((d) => d.notes.usedHidden)) console.log(`  ${d.f}: nothing was visible, so the shapes in its hidden layer were used. Check it.`);
  for (const d of changed) console.log(`  ${d.f}: ` + ["hidden", "white", "rect", "line", "other"].filter((k) => d.notes[k]).map((k) => `${d.notes[k]} ${k}`).join(", ") + `; kept ${d.notes.kept}`);
  console.log(`\nToo close to the edge (${r.tight.length}):`);
  r.tight.forEach((t) => console.log("  " + t));
  console.log(`\nCould not tidy (${r.failed.length}):`);
  r.failed.forEach((t) => console.log("  " + t));
  console.log(`\nCheck them by eye: ${path.join(out, "preview.html")}`);
  if (r.failed.length) process.exitCode = 1;
}

module.exports = { cleanSvg, parseXml, run };
