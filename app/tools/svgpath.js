// Minimal SVG path-data reader: parses a "d" string, converts it to absolute commands,
// measures its bounding box, and moves or scales it. No dependencies.
"use strict";

const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

// "M10,20l5-5z" -> [{c:"M",a:[10,20]},{c:"l",a:[5,-5]},{c:"z",a:[]}]
function parse(d) {
  const out = [], num = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
  let i = 0, cmd = null, nums = [];
  const flush = () => {
    if (!cmd) return;
    const n = ARGS[cmd.toUpperCase()];
    if (n === 0) { if (nums.length) throw new Error(`Path command ${cmd} takes no numbers`); out.push({ c: cmd, a: [] }); return; }
    if (nums.length === 0 || nums.length % n) throw new Error(`Path command ${cmd} has ${nums.length} numbers, expected a multiple of ${n}`);
    for (let k = 0; k < nums.length; k += n) {
      // Extra pairs after M/m are line-tos.
      const c = k > 0 && (cmd === "M" || cmd === "m") ? (cmd === "M" ? "L" : "l") : cmd;
      out.push({ c, a: nums.slice(k, k + n) });
    }
  };
  while (i < d.length) {
    const ch = d[i];
    if (/[\s,]/.test(ch)) { i++; continue; }
    if (ch in ARGS || ch.toUpperCase() in ARGS && /[a-z]/.test(ch)) { flush(); cmd = ch; nums = []; i++; continue; }
    if (!cmd) throw new Error("Path data must start with a command");
    // Arc flags (4th and 5th number of each arc) are single digits and may be written without separators.
    const p = nums.length % 7;
    if ((cmd === "A" || cmd === "a") && (p === 3 || p === 4)) {
      if (ch !== "0" && ch !== "1") throw new Error("Arc flag must be 0 or 1");
      nums.push(+ch); i++; continue;
    }
    num.lastIndex = i;
    const m = num.exec(d);
    if (!m) throw new Error(`Unexpected "${ch}" in path data`);
    nums.push(parseFloat(m[0])); i = num.lastIndex;
  }
  flush();
  return out;
}

// Converts to absolute M, L, C, Q, A, Z (H, V, S, T become L, C, Q).
function toAbsolute(segs) {
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, lc = null, lq = null, prev = "";
  for (const { c, a } of segs) {
    const rel = c === c.toLowerCase(), C = c.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    let seg;
    switch (C) {
      case "M": x = a[0] + ox; y = a[1] + oy; sx = x; sy = y; seg = { c: "M", a: [x, y] }; break;
      case "L": x = a[0] + ox; y = a[1] + oy; seg = { c: "L", a: [x, y] }; break;
      case "H": x = a[0] + (rel ? x : 0); seg = { c: "L", a: [x, y] }; break;
      case "V": y = a[0] + (rel ? y : 0); seg = { c: "L", a: [x, y] }; break;
      case "C": seg = { c: "C", a: [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy] }; break;
      case "S": {
        const r = prev === "C" && lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y];
        seg = { c: "C", a: [r[0], r[1], a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy] }; break;
      }
      case "Q": seg = { c: "Q", a: [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy] }; break;
      case "T": {
        const r = prev === "Q" && lq ? [2 * x - lq[0], 2 * y - lq[1]] : [x, y];
        seg = { c: "Q", a: [r[0], r[1], a[0] + ox, a[1] + oy] }; break;
      }
      case "A": seg = { c: "A", a: [a[0], a[1], a[2], a[3], a[4], a[5] + ox, a[6] + oy] }; break;
      case "Z": x = sx; y = sy; seg = { c: "Z", a: [] }; break;
    }
    if (seg.c === "C") { lc = [seg.a[2], seg.a[3]]; x = seg.a[4]; y = seg.a[5]; }
    if (seg.c === "Q") { lq = [seg.a[0], seg.a[1]]; x = seg.a[2]; y = seg.a[3]; }
    if (seg.c === "A") { x = seg.a[5]; y = seg.a[6]; }
    prev = seg.c;
    out.push(seg);
  }
  return out;
}

// Bounding box of absolute segments. Curves are sampled, which is accurate to well under a pixel here.
function bbox(abs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, x = 0, y = 0;
  const add = (px, py) => { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; };
  let sx = 0, sy = 0;
  for (const { c, a } of abs) {
    if (c === "M") { x = a[0]; y = a[1]; sx = x; sy = y; add(x, y); }
    else if (c === "L") { x = a[0]; y = a[1]; add(x, y); }
    else if (c === "C") {
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, u = 1 - t;
        add(u * u * u * x + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t * t * t * a[4],
            u * u * u * y + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t * t * t * a[5]);
      }
      x = a[4]; y = a[5];
    } else if (c === "Q") {
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, u = 1 - t;
        add(u * u * x + 2 * u * t * a[0] + t * t * a[2], u * u * y + 2 * u * t * a[1] + t * t * a[3]);
      }
      x = a[2]; y = a[3];
    } else if (c === "A") {
      // Conservative: include the end point and the full radius box around both ends.
      const r = Math.max(Math.abs(a[0]), Math.abs(a[1]));
      add(x, y); add(a[5], a[6]);
      add(Math.min(x, a[5]) - r, Math.min(y, a[6]) - r); add(Math.max(x, a[5]) + r, Math.max(y, a[6]) + r);
      x = a[5]; y = a[6];
    } else if (c === "Z") { x = sx; y = sy; }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// Uniform scale s about the origin, then move by (tx, ty).
function transform(abs, s, tx, ty) {
  const P = (v, i) => (i % 2 === 0 ? v * s + tx : v * s + ty);
  return abs.map(({ c, a }) => {
    if (c === "A") return { c, a: [a[0] * s, a[1] * s, a[2], a[3], a[4], a[5] * s + tx, a[6] * s + ty] };
    return { c, a: a.map(P) };
  });
}

function round(v, dp) { const r = Number(v.toFixed(dp)); return Object.is(r, -0) ? 0 : r; }

function stringify(abs, dp = 2) {
  return abs.map(({ c, a }) => c + a.map((v, i) => (c === "A" && (i === 3 || i === 4) ? v : round(v, dp))).join(" ")).join("");
}

// Polygon / polyline points -> absolute path.
function fromPoints(points, close) {
  const n = (points.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number);
  if (n.length < 4 || n.length % 2) throw new Error("Polygon has an odd number of coordinates");
  const segs = [];
  for (let i = 0; i < n.length; i += 2) segs.push({ c: i ? "L" : "M", a: [n[i], n[i + 1]] });
  if (close) segs.push({ c: "Z", a: [] });
  return segs;
}

module.exports = { parse, toAbsolute, bbox, transform, stringify, fromPoints };
