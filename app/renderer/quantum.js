/* Quantum travel (user 2026-12-28, from the mockup in Mockups/quantum-mockup.gif).
   1. The Quantum button: pulses in the maker's "cal" colour while the drive calibrates, with a thin line that fills along its foot,
      and glows steadily in the "rdy" colour once it is ready (green on most makers, red on Esperia). mfd.js puts the class on.
   2. The jump screen: while travelling, the cockpit-style Ship page shows only the jump, in the maker's own frame: the ship with
      light rushing past, time to arrival, distance to go, destination, quantum fuel and how much of the way is done. The rest of
      the page is hidden, except analogue gauges and real switches (Kruger's dials, Mirai's and Crusader's switches). Drake draws
      its own (drake.js: drums, dials and fuel meters stay, flaps show the jump). A maker without a cockpit page gets "std".
   The stream has no total distance, so progress is measured from the longest distance seen in this jump.
   Coordinates are panel pixels, as in the cockpit modules (the view box starts at the safe area, x 25, y 5).
   The first part has no DOM, so the tests can check it. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDQuantum = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return Math.round(v * 10) / 10; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // ---- What the drive is doing: {p: "" | "cal" | "rdy" | "go", pct: 0-100 or null, word: page title or ""} ----
  // Calibrating is "aligning" with spool or calibration not full yet. In case the game reports calibration while its state still
  // says idle (not seen live yet), a calibration above zero counts too.
  var FULL = 0.995;
  function phase(q) {
    q = q || {};
    if (q.state === "traveling") return { p: "go", pct: null, word: "Quantum travel" };
    var c = num(q.calibration) ? clamp(q.calibration, 0, 1) : null, s = num(q.spool) ? clamp(q.spool, 0, 1) : null;
    if (q.state !== "aligning" && !(q.state === "idle" && c > 0)) return { p: "", pct: null, word: "" };
    if (c !== null && c < FULL) return { p: "cal", pct: Math.floor(c * 100), word: "Calibrating " + Math.floor(c * 100) + "%" };
    if (s !== null && s < FULL) return { p: "cal", pct: Math.floor(s * 100), word: "Spooling " + Math.floor(s * 100) + "%" };
    return c === null && s === null ? { p: "cal", pct: null, word: "Calibrating" } : { p: "rdy", pct: 100, word: "Ready to jump" };
  }

  // Progress of a jump: feed it every reading; percent done, or null without a distance.
  function createJump() {
    var start = 0;
    return { push: function (q) {
      if (!q || q.state !== "traveling") { start = 0; return null; }
      if (!num(q.dist) || q.dist < 0) return null;
      start = Math.max(start, q.dist);
      return start > 0 ? clamp((1 - q.dist / start) * 100, 0, 100) : null;
    } };
  }

  // Distance as the game's HUD writes it: [number, unit].
  function dist(m) {
    if (!num(m)) return ["--", ""];
    var a = Math.abs(m);
    if (a >= 999.5e6) return [(a / 1e9).toFixed(a >= 99.95e9 ? 0 : a >= 9.995e9 ? 1 : 2), "Gm"];
    if (a >= 999.5e3) return [(a / 1e6).toFixed(a >= 99.95e6 ? 0 : 1), "Mm"];
    if (a >= 999.5) return [(a / 1e3).toFixed(a >= 99.95e3 ? 0 : 1), "km"];
    return [String(Math.round(a)), "m"];
  }
  function eta(s) {
    if (!num(s)) return "-:--";
    s = Math.max(0, Math.round(s));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = ("0" + s % 60).slice(-2);
    return h ? h + ":" + ("0" + m).slice(-2) + ":" + ss : m + ":" + ss;
  }
  // A long name on two lines: split at the space nearest the middle.
  function two(s) {
    var best = -1, i;
    for (i = 0; i < s.length; i++) if (s[i] === " " && (best < 0 || Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2))) best = i;
    return best < 0 ? [s, ""] : [s.slice(0, best), s.slice(best + 1)];
  }

  // ---- Light rushing past ----
  // Fixed pseudo-random places, so the pattern is the same every time. near: fewer, wider, faster, drawn over the ship.
  var FIXED = ["#4fe6ff", "#9dffb8", "#ffffff", "#b98cff"]; // the user's colours; Drake and Esperia use their own
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); }
  function streakDefs(id, colours) {
    return colours.map(function (c, i) { return '<linearGradient id="' + id + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity="0"/><stop offset="1" stop-color="' + c + '"/></linearGradient>'; }).join("");
  }
  function streaks(id, colours, x0, y0, w, h, n, near) {
    var s = "";
    for (var i = 0; i < n; i++) {
      var k = i + (near ? 500 : 0), x = x0 + w * (i + rnd(k)) / n, L = (near ? 130 : 60) + rnd(k + 9) * 90, v = (near ? 620 : 330) + rnd(k + 3) * 260, W = near ? 4.5 + rnd(k) * 2.5 : 1.6 + rnd(k) * 2, d = (h + L) / v;
      s += '<rect class="qx-s" x="' + f1(x) + '" y="' + f1(y0 - L) + '" width="' + f1(W) + '" height="' + Math.round(L) + '" rx="' + f1(W / 2) + '" fill="url(#' + id + i % colours.length + ')" opacity="' + (near ? 0.85 : 0.6) +
        '" style="--h:' + Math.round(h + L) + "px;animation-duration:" + d.toFixed(2) + "s;animation-delay:-" + (rnd(k + 5) * d).toFixed(2) + 's"/>';
    }
    return s;
  }
  // The same on its own, for a page that draws its own ship (drake.js).
  function layer(which, colours, w, h) {
    var id = "qs-" + which, near = which === "near";
    return '<svg viewBox="0 0 ' + w + " " + h + '"><defs>' + streakDefs(id, colours) + "</defs>" + streaks(id, colours, 6, 0, w - 16, h, near ? 6 : 16, near) + "</svg>";
  }

  // ---- Building blocks of the screens ----
  // o: {a: anchor, k: data-q name, w: weight, max: widest it may get (it shrinks to fit), x: more attributes}
  function T(x, y, s, z, c, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (o.a ? ' text-anchor="' + o.a + '"' : "") + (o.w ? ' font-weight="' + o.w + '"' : "") + (o.k ? ' data-q="' + o.k + '"' : "") + (o.max ? ' data-max="' + o.max + '"' : "") + (o.x || "") + ">" + s + "</text>";
  }
  // A number with its unit in one text, so the unit always follows it.
  function D(x, y, z, c, uz, uc, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (o.a ? ' text-anchor="' + o.a + '"' : "") + (o.w ? ' font-weight="' + o.w + '"' : "") + ' data-max="' + (o.max || 200) + '"' + (o.x || "") + '><tspan data-q="dist"></tspan><tspan data-q="unit" dx="' + f1(uz * 0.35) + '" font-size="' + uz + '" fill="' + uc + '"></tspan></text>';
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (more || "") + "/>"; }
  // The way there: a line with a marker on it.
  function route(x0, x1, y, c, w) {
    return P("M" + x0 + " " + y + "H" + x1, c, w || 4, ' stroke-opacity=".28" stroke-linecap="round"') + '<g data-q="way" data-x="' + x0 + " " + x1 + '"><path data-q="run" d="M' + x0 + " " + y + 'H' + x0 + '" data-y="' + y + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 4) + '" stroke-linecap="round"/><path data-q="mark" d="M11 0l-16 -9l4 9l-4 9z" fill="#fff" data-y="' + y + '"/></g>' +
      '<circle cx="' + x0 + '" cy="' + y + '" r="5" fill="' + c + '"/><circle cx="' + x1 + '" cy="' + y + '" r="7" fill="none" stroke="' + c + '" stroke-width="2.4"/>';
  }
  // Quantum fuel as a stack of n cells, lit from the foot (or a row, lit from the left). r: corner radius.
  function stack(x, y, w, h, n, on, off, r, g, row) {
    var s = "", c = ((row ? w : h) - g * (n - 1)) / n;
    for (var i = 0; i < n; i++) s += '<rect x="' + f1(row ? x + i * (c + g) : x) + '" y="' + f1(row ? y : y + i * (c + g)) + '" width="' + f1(row ? c : w) + '" height="' + f1(row ? h : c) + '" rx="' + (r || 0) + '"/>';
    return '<g fill="' + off + '" stroke="' + on + '" stroke-opacity=".45">' + s + '</g><clipPath id="qx-fu"><rect data-q="fuel" data-b="' + [x - 2, y - 1, w + 4, h + 2, row ? 1 : 0].join(" ") + '" width="0" height="0"/></clipPath><g data-q="cells" data-on="' + on + '" fill="' + on + '" clip-path="url(#qx-fu)">' + s + "</g>";
  }
  function rect(x, y, w, h, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '"/>'; }

  // One screen: the window's shape (svg), its box for the streaks, the ship in it [cx, cy, size], then the readings.
  // m = the maker's entry below; shape = {d, box} of the ship.
  function scene(m, shape, win, box, ship, extra) {
    var b = shape.box, k = f1(ship[2] / Math.max(b.w, b.h) * 1000) / 1000, c = m.st || FIXED, X = function (a, n) { return streaks("qx-c", c, box[0], box[1], box[2], box[3], n, a); };
    return '<defs>' + streakDefs("qx-c", c) + '<radialGradient id="qx-g"><stop offset="0" stop-color="' + (m.glow || m.ac) + '" stop-opacity=".5"/><stop offset="1" stop-color="' + (m.glow || m.ac) + '" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="qx-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (m.top || "#fff") + '"/><stop offset=".6" stop-color="' + (m.hull || m.ac) + '"/></linearGradient><clipPath id="qx-w">' + win + "</clipPath></defs>" +
      '<g clip-path="url(#qx-w)">' + (extra || "") + X(false, Math.round(box[2] / 15)) + '<ellipse cx="' + ship[0] + '" cy="' + ship[1] + '" rx="' + f1(Math.min(ship[2] * 0.72, ship[0] - box[0], box[0] + box[2] - ship[0])) + '" ry="' + f1(ship[2] * 0.78) + '" fill="url(#qx-g)"/>' +
      '<path data-q="ship" d="' + shape.d + '" fill="url(#qx-h)" transform="translate(' + ship[0] + " " + ship[1] + ") scale(" + k + ") translate(" + f1(-b.x - b.w / 2) + " " + f1(-b.y - b.h / 2) + ')"/>' + X(true, Math.max(4, Math.round(box[2] / 50))) + "</g>";
  }
  var DARK = ' style="paint-order:stroke;stroke:#000b;stroke-width:5px"'; // for words over the streaks
  var TWO = ' data-two="1"'; // a name that would get too small goes on two lines
  // Anvil and Origin have the same panels: a strip, the ship's screen, a tall one, the flight screen and a wide one at the foot.
  function five(m, q, cells) {
    return scene(m, q.shape, rect(146, 180, 398, 220, 5), [146, 180, 398, 220], [m.cx || 345, 291, 188]) +
      T(155, 144, "DESTINATION", m.lz, m.lb, m.o) + T(647, 146, "", 21, m.tx, { k: "dest", a: "end", max: 340, w: m.w }) +
      T(612, 199, "QTM FUEL", m.lz - 1, m.lb, { a: "middle", x: m.o.x }) + T(612, 224, "", 20, m.tx, { k: "fuelt", a: "middle", w: m.w }) + cells +
      T(155, 447, "TIME TO ARRIVAL", m.lz, m.lb, m.o) + T(153, 506, "", 56, m.big, { k: "eta", max: 215, w: m.w }) + T(385, 447, "DISTANCE", m.lz, m.lb, m.o) + D(384, 502, 34, m.tx, 15, m.sb, { max: 155, w: m.w }) +
      P("M155 527H538", m.lb, 1, ' stroke-opacity=".35"') + T(155, 558, "JUMP DONE", m.lz, m.lb, m.o) + T(538, 560, "", 23, m.tx, { k: "pct", a: "end", w: m.w }) + route(168, 632, 628, m.ac, 5);
  }

  // ---- The makers. cal, rdy: button and title colours; ink: text on the lit button; st: streak colours (default FIXED);
  // plain: the title keeps its own colour (it is dark on a bright plate); keep(x, y): which parts of the page stay; draw(m, q). ----
  var M = {
    drake: { cal: "#ff8a3c", rdy: "#8df08a", ink: "#17120b", st: ["#ffd99a", "#ffb060", "#fff3dc", "#ff8058"] },
    std: { cls: "qx-stdv", box: "140 118 520 552", cal: "#ffbe46", rdy: "#7dffa0", ink: "#0a0f14", ac: "var(--acc)", lb: "var(--dim)", tx: "var(--text)", draw: function (m, q) {
      return '<rect x="142" y="120" width="516" height="548" rx="6" fill="var(--panel)" stroke="var(--line)" stroke-width="2"/>' + scene(m, q.shape, rect(144, 122, 512, 286, 4), [144, 122, 512, 286], [400, 272, 230]) +
        T(160, 150, "DESTINATION", 15, m.lb) + T(160, 178, "", 24, m.tx, { k: "dest", max: 150, w: 700, x: DARK + TWO }) + P("M158 410H642", "var(--line)", 2) +
        T(160, 442, "TIME TO ARRIVAL", 15, m.lb) + T(157, 510, "", 72, m.ac, { k: "eta", max: 240, w: 700 }) + T(420, 442, "DISTANCE", 15, m.lb) + D(419, 482, 38, m.tx, 18, m.lb, { max: 220, w: 700 }) +
        T(160, 556, "QUANTUM FUEL", 15, m.lb) + T(640, 557, "", 20, m.tx, { k: "fuelt", a: "end", w: 700 }) + stack(290, 543, 290, 14, 20, "var(--acc)", "#060a10", 1, 3, 1) + route(168, 632, 606, m.ac, 5) + T(400, 646, "", 18, m.tx, { k: "pct", a: "middle", w: 700 });
    } },
    anvil: { cls: "av", plain: 1, cal: "#ffb648", rdy: "#9dff5a", ink: "#0f1a14", ac: "#5fe8bf", lb: "#5fe8bf", sb: "#7fb4dc", tx: "#d5fff0", big: "#d5fff0", lz: 14.5, o: {}, draw: function (m, q) { return five(m, q, stack(586, 240, 52, 322, 22, m.ac, "#183b31", 1, 3)); } },
    origin: { cls: "og", plain: 1, cx: 390, cal: "#ffbe5a", rdy: "#6dffa8", ink: "#0a0b0d", ac: "#a9c6fb", glow: "#5f86d8", lb: "#c9dcff", sb: "#98a0b2", tx: "#ffffff", big: "#ffffff", lz: 18, w: 500, o: { x: ' letter-spacing="1"' }, draw: function (m, q) { return five(m, q, stack(586, 240, 52, 322, 20, m.ac, "#0c0f16", 2, 4)); } },
    aegis: { cls: "ag", cal: "#ffbe46", rdy: "#7dffa0", ink: "#071014", ac: "#8fdbe4", lb: "#8fdbe4", tx: "#e4f4f8", draw: function (m, q) {
      return scene(m, q.shape, '<path d="M176 121H624L642 394H158z"/>', [165, 118, 470, 278], [400, 262, 214]) + '<rect x="172" y="126" width="196" height="66" rx="3" fill="#04090bd0"/>' + T(182, 144, "DESTINATION", 14, m.lb) + T(182, 169, "", 21, m.tx, { k: "dest", max: 178, x: TWO }) +
        T(184, 500, "TIME TO ARRIVAL", 15, m.lb) + T(181, 560, "", 68, "#fff", { k: "eta", max: 185 }) + T(388, 500, "DISTANCE TO GO", 15, m.lb) + D(386, 556, 50, m.tx, 20, m.lb, { max: 150 }) +
        '<rect x="546" y="484" width="76" height="98" rx="4" fill="#1b3c44" stroke="#5ea6b0"/>' + T(584, 505, "QTM FUEL", 13, "#cfeef2", { a: "middle" }) + stack(566, 512, 36, 42, 4, m.ac, "#0c1e22", 0, 4) + T(584, 574, "", 16, "#fff", { k: "fuelt", a: "middle" }) +
        route(192, 604, 612, m.ac, 5) + T(184, 642, "JUMP", 13, m.lb) + T(400, 644, "", 16, "#fff", { k: "pct", a: "middle" }) + T(618, 642, "ARRIVAL", 13, m.lb, { a: "end" });
    } },
    rsi: { cls: "rs", cal: "#ffa23c", rdy: "#5dffa0", ink: "#15161e", ac: "#a9c4f4", lb: "#cfc9ee", tx: "#ffffff", draw: function (m, q) {
      return scene(m, q.shape, rect(143, 122, 514, 262, 4), [230, 122, 340, 262], [400, 254, 216]) + T(153, 147, "DESTINATION", 13, m.lb) + T(153, 174, "", 22, m.tx, { k: "dest", max: 170, x: DARK + TWO }) + P("M143 385H657", m.lb, 1.2, ' stroke-opacity=".5"') +
        '<path d="M161 400H461L469 408V457L461 465H161L153 457V408Z" fill="#0d0f15" stroke="' + m.lb + '" stroke-opacity=".45" stroke-width="1.2"/>' + P("M153 418V408L161 400H175M447 400H461L469 408V418M469 447V457L461 465H447M175 465H161L153 457V447", "#fff", 2.2) +
        T(168, 429, "TIME TO", 13, m.lb) + T(168, 447, "ARRIVAL", 13, m.lb) + T(456, 450, "", 50, "#fff", { k: "eta", a: "end", max: 200 }) + T(153, 500, "DISTANCE", 13, m.lb) + D(152, 544, 40, m.tx, 17, m.lb, { max: 200 }) + T(469, 500, "JUMP DONE", 13, m.lb, { a: "end" }) + T(469, 540, "", 30, m.tx, { k: "pct", a: "end" }) +
        T(600, 414, "QTM FUEL", 13, m.lb, { a: "middle" }) + stack(570, 426, 60, 130, 10, "#a9c4f4", "#23222b", 5, 3) + T(600, 578, "", 18, m.tx, { k: "fuelt", a: "middle" }) + route(161, 638, 600, m.ac, 5);
    } },
    misc: { cls: "mi", cal: "#ffb43c", rdy: "#8dff7a", ink: "#0d0f10", ac: "#45e6d6", hull: "#d8c08a", top: "#fff6dc", glow: "#2f8f88", lb: "#f4dc9c", tx: "#fffaf0", draw: function (m, q) {
      return scene(m, q.shape, rect(148, 122, 504, 276, 8), [148, 122, 504, 276], [400, 262, 222]) + T(162, 147, "DESTINATION", 15, m.lb) + T(162, 175, "", 26, m.tx, { k: "dest", max: 180, x: DARK + TWO }) + P("M162 400H638", "#9b8c68", 1.2, ' stroke-opacity=".6"') +
        T(162, 430, "TIME TO ARRIVAL", 15, m.lb) + T(158, 503, "", 84, m.ac, { k: "eta", max: 235 }) + T(423, 430, "DISTANCE", 15, m.lb) + D(422, 469, 40, m.tx, 18, m.lb, { max: 210 }) +
        T(423, 499, "QUANTUM FUEL", 15, m.lb) + T(638, 500, "", 21, m.tx, { k: "fuelt", a: "end" }) + stack(423, 509, 215, 9, 10, m.ac, "#2c2620", 0, 3, 1) + route(170, 630, 556, m.ac, 4) + T(400, 594, "", 20, m.tx, { k: "pct", a: "middle" });
    } },
    kruger: { cls: "kr", cal: "#ffb648", rdy: "#a8ff5c", ink: "#0b0d0a", ac: "#86f7cf", hull: "#b9cdb0", top: "#fffbe6", glow: "#3f8f74", lb: "#b9b590", tx: "#fff3cf", keep: function (x, y) { return y > 372; }, draw: function (m, q) {
      return scene(m, q.shape, '<path d="M250 118H550Q556 230 540 322H260Q244 230 250 118Z"/>', [246, 118, 308, 206], [400, 222, 172]) +
        T(212, 137, "ARRIVAL", 9.5, m.lb) + T(211, 172, "", 30, m.ac, { k: "eta", max: 112, x: DARK }) + T(588, 137, "DISTANCE", 9.5, m.lb, { a: "end" }) + D(588, 168, 22, m.tx, 11, m.lb, { a: "end", max: 112 }) +
        T(188, 226, "QTM", 9.5, m.lb, { a: "middle" }) + T(188, 247, "", 16, m.tx, { k: "fuelt", a: "middle", max: 70 }) + T(612, 226, "JUMP", 9.5, m.lb, { a: "middle" }) + T(612, 247, "", 16, m.tx, { k: "pct", a: "middle", max: 70 }) + T(400, 335, "", 13, m.tx, { k: "dest", a: "middle", max: 270, x: DARK }) + route(262, 538, 350, m.ac, 3);
    } },
    argo: { cls: "ar", plain: 1, cal: "#ff8f2e", rdy: "#7dff9a", ink: "#1a1d1b", ac: "#f5e45a", hull: "#d9d6c0", top: "#fffdf0", glow: "#8f8a4a", lb: "#a9b0ab", tx: "#f3f1e4", w: 600, draw: function (m, q) {
      return scene(m, q.shape, rect(286, 124, 290, 322, 0), [286, 124, 290, 322], [428, 286, 246]) + T(160, 148, "TIME TO ARRIVAL", 15, m.lb) + T(158, 202, "", 60, m.ac, { k: "eta", max: 124, w: 600 }) +
        T(160, 246, "DISTANCE", 15, m.lb) + D(159, 283, 36, m.tx, 17, m.lb, { max: 124, w: 600 }) + T(160, 328, "JUMP DONE", 15, m.lb) + T(159, 363, "", 32, m.tx, { k: "pct", w: 600 }) +
        T(612, 148, "QTM FUEL", 15, m.lb, { a: "middle" }) + T(612, 169, "", 20, m.tx, { k: "fuelt", a: "middle", w: 600 }) + stack(588, 180, 48, 262, 20, m.ac, "#474f50", 0, 5) +
        T(160, 482, "DESTINATION", 15, m.lb) + T(159, 513, "", 30, m.tx, { k: "dest", max: 470, w: 600 }) + route(168, 630, 546, m.ac, 5);
    } },
    gatac: { cls: "gt", cal: "#ff8cc4", rdy: "#8dffb4", ink: "#0f0d26", ac: "#74f1ec", hull: "#a99bff", top: "#d9f7ff", glow: "#7a5fe0", lb: "#bdb2ff", tx: "#f7f3ff", keep: null, draw: function (m, q) {
      return scene(m, q.shape, '<ellipse cx="400" cy="256" rx="150" ry="144"/>', [250, 112, 300, 288], [400, 254, 218]) + T(140, 142, "DISTANCE", 13, m.lb) + D(139, 176, 32, m.tx, 15, m.lb, { max: 116, w: 600 }) + T(140, 220, "JUMP DONE", 13, m.lb) + T(139, 249, "", 25, m.tx, { k: "pct", w: 600 }) +
        T(660, 142, "QTM FUEL", 13, m.lb, { a: "end" }) + T(660, 170, "", 25, m.tx, { k: "fuelt", a: "end", w: 600 }) + '<defs><linearGradient id="qx-gf" gradientUnits="userSpaceOnUse" x1="0" y1="352" x2="0" y2="132"><stop offset="0" stop-color="#ff8cc4"/><stop offset=".3" stop-color="#a78dff"/><stop offset="1" stop-color="#74f1ec"/></linearGradient></defs>' +
        P("M650 352L571 172", "#4a4290", 13) + '<path data-q="slant" d="M650 352L571 172" pathLength="100" stroke-dasharray="0 200" fill="none" stroke="url(#qx-gf)" stroke-width="13"/>' + P("M633 352H667M556 172H586", "#fff", 1.4) +
        T(400, 430, "TIME TO ARRIVAL", 13, m.lb, { a: "middle" }) + T(400, 482, "", 50, "#fff", { k: "eta", a: "middle", max: 190, w: 600 }) +
        T(141, 524, "DESTINATION", 13, m.lb) + T(140, 553, "", 26, m.tx, { k: "dest", max: 510, w: 500 }) + route(148, 652, 582, m.ac, 4);
    } },
    outland: { cls: "ol", cal: "#ffae3b", rdy: "#74ff8a", ink: "#101312", ac: "#dcf352", hull: "#b9c6c0", glow: "#6f7c2a", lb: "#a9b4b6", tx: "#f4f6f1", draw: function (m, q) {
      return scene(m, q.shape, rect(268, 118, 256, 312, 0), [268, 118, 256, 312], [398, 274, 226]) + P("M136 131V188M136 236V290M136 326V368", m.ac, 2) + T(146, 141, "ARRIVAL", 11.5, m.lb) + T(144, 184, "", 38, m.ac, { k: "eta", max: 122 }) + T(146, 246, "DISTANCE", 11.5, m.lb) + D(145, 276, 24, m.tx, 12, m.lb, { max: 120 }) + T(146, 336, "JUMP DONE", 10.5, m.lb) + T(145, 362, "", 20, m.tx, { k: "pct" }) +
        P("M136 436H520", m.ac, 1, ' stroke-opacity=".5"') + T(136, 457, "DESTINATION", 10.5, m.lb) + T(135, 482, "", 19, m.tx, { k: "dest", max: 384 }) + T(613, 151, "", 18, m.tx, { k: "fuelt", a: "middle" }) + stack(580, 166, 66, 292, 10, "#45dccd", "#2b3234", 9, 11) + T(613, 486, "QUANTUM", 10.5, m.lb, { a: "middle" }) + route(150, 646, 560, m.ac, 4);
    } },
    aopoa: { cls: "ao", cal: "#ffb22e", rdy: "#c3f52a", ink: "#1c1a00", ac: "#35e3e0", hull: "#4fdcd9", lb: "#4db2ee", tx: "#eafffd", draw: function (m, q) {
      var I = { x: ' class="ao-i"' }; return scene(m, q.shape, '<path d="M296 126H496Q504 126 505 134L546 482Q546 490 538 490H262Q253 490 254 482L287 134Q288 126 296 126Z"/>', [250, 124, 300, 368], [399, 300, 212]) + T(126, 157, "ARRIVAL", 14, m.lb, I) + T(125, 203, "", 50, "#c3f52a", { k: "eta", max: 122 }) + T(126, 250, "DISTANCE", 14, m.lb, I) + D(125, 285, 32, m.tx, 15, "#8fb0b8", { max: 116 }) +
        T(126, 332, "JUMP DONE", 14, m.lb, I) + T(125, 364, "", 28, m.tx, { k: "pct" }) + T(576, 157, "QTM FUEL", 14, m.lb, { a: "middle", x: ' class="ao-i"' }) + T(642, 158, "", 19, m.tx, { k: "fuelt", a: "middle" }) + '<g transform="translate(554 176) skewX(9)">' + stack(0, 0, 58, 280, 10, "#c3f52a", "#0b3a4a", 2, 5) + "</g>" +
        T(126, 545, "DESTINATION", 14, m.lb, I) + T(664, 547, "", 22, m.tx, { k: "dest", a: "end", max: 410 }) + route(134, 658, 574, m.ac, 4);
    } },
    mirai: { cls: "mr", cal: "#ffa05f", rdy: "#8dff9d", ink: "#0b0c0e", ac: "#a5f7e6", hull: "#aab6e8", glow: "#6f82d8", lb: "#bccaff", tx: "#f3f6f2", keep: function (x, y) { return y > 506; }, draw: function (m, q) {
      return scene(m, q.shape, rect(258, 104, 320, 290, 0), [258, 104, 320, 290], [416, 258, 224]) + T(134, 143, "ARRIVAL", 14, m.lb) + T(132, 193, "", 56, m.ac, { k: "eta", max: 126, w: 600 }) + T(134, 243, "DISTANCE", 14, m.lb) + D(133, 278, 32, m.tx, 15, m.lb, { max: 122, w: 600 }) + T(134, 326, "JUMP DONE", 14, m.lb) + T(133, 357, "", 27, m.tx, { k: "pct", w: 600 }) +
        T(632, 143, "QTM FUEL", 14, m.lb, { a: "middle" }) + T(632, 165, "", 20, m.tx, { k: "fuelt", a: "middle", w: 600 }) + stack(602, 176, 60, 214, 10, "#ff5f7e", "#232b44", 0, 4) + P("M134 404H666", m.lb, 1, ' stroke-opacity=".35"') + T(134, 426, "DESTINATION", 14, m.lb) + T(133, 455, "", 26, m.tx, { k: "dest", max: 530, w: 600 }) + route(142, 658, 482, m.ac, 4);
    } },
    banu: { cls: "bn", cal: "#ff9a3c", rdy: "#b8ff4a", ink: "#141006", ac: "#e2fb62", hull: "#d0936a", top: "#fff0da", glow: "#8f7a2a", lb: "#ff7a50", tx: "#fff3df", draw: function (m, q) {
      return scene(m, q.shape, '<path d="M293 108H507L584 427L531 586H266L214 427Z"/>', [214, 106, 372, 482], [400, 306, 262]) + T(130, 127, "ARRIVAL", 13.5, m.lb) + T(128, 178, "", 50, m.ac, { k: "eta", max: 122, w: 700 }) + T(130, 224, "DISTANCE", 13.5, m.lb) + D(129, 256, 28, m.tx, 14, m.lb, { max: 98, w: 700 }) + T(130, 466, "JUMP DONE", 13, m.lb) + T(129, 501, "", 30, m.tx, { k: "pct", w: 700, max: 76 }) +
        T(664, 127, "QTM", 13.5, m.lb, { a: "end" }) + stack(620, 138, 48, 282, 12, m.ac, "#38110a", 0, 4) + T(604, 466, "FUEL", 13, m.lb) + T(603, 501, "", 28, m.tx, { k: "fuelt", w: 700, max: 70 }) + T(400, 538, "DESTINATION", 13.5, m.lb, { a: "middle", x: DARK }) + T(400, 566, "", 24, m.tx, { k: "dest", a: "middle", w: 700, max: 256, x: DARK }) + route(140, 660, 626, m.ac, 4);
    } },
    esperia: { cls: "es", cal: "#c40d16", rdy: "#ff2a35", ink: "#fff0f2", title: ["#ff4f45", "#ffb3c4"], st: ["#ff1a1c", "#ff9db4", "#ff4f45", "#ffd0da"], ac: "#ff1a1c", top: "#ff9db4", lb: "#ff4f45", sb: "#b86f6d", tx: "#ff4f45", draw: function (m, q) {
      var K = ' stroke="#ff9db4" stroke-width=".8"', c = '<circle cx="400" cy="253" r="136" ';
      return scene(m, q.shape, '<circle cx="400" cy="253" r="132"/>', [268, 118, 264, 270], [400, 253, 200], '<circle cx="400" cy="253" r="136" fill="#0b0406"/>') + c + 'fill="none" stroke="#ff4f45" stroke-opacity=".35" stroke-width="7"/>' + c + 'data-q="ring" pathLength="100" stroke-dasharray="0 200" fill="none" stroke="#ff2a30" stroke-width="7" transform="rotate(-90 400 253)" style="filter:drop-shadow(0 0 5px #ff1a1c)"/>' +
        '<g transform="skewY(-9)">' + T(133, 166, "DISTANCE", 16, m.lb, { w: 600 }) + T(131, 205, "", 42, m.ac, { k: "dist", max: 120, w: 700, x: K }) + '<text x="133" y="226" font-size="14" fill="' + m.sb + '"><tspan data-q="unit"></tspan> TO GO</text>' + T(133, 520, "JUMP DONE", 12, m.sb) + T(133, 543, "", 20, m.lb, { k: "pct", w: 600 }) + "</g>" +
        '<g transform="skewY(9)">' + T(600, 31, "QTM FUEL", 15, m.lb, { a: "middle", w: 600 }) + T(600, 54, "", 20, m.lb, { k: "fuelt", a: "middle", w: 600 }) + stack(574, 64, 52, 222, 10, "#ff1118", "#1a0609", 0, 4) + T(668, 393, "TO", 12, m.sb, { a: "end" }) + T(668, 416, "", 20, m.lb, { k: "dest1", a: "end", max: 150, w: 600 }) + T(668, 438, "", 20, m.lb, { k: "dest2", a: "end", max: 150, w: 600 }) + "</g>" +
        T(400, 463, "ARRIVAL", 16, m.lb, { a: "middle", w: 600 }) + T(400, 505, "", 44, m.ac, { k: "eta", a: "middle", max: 140, w: 700, x: K }) + T(400, 559, "QTM", 27, m.lb, { a: "middle", w: 700 });
    } },
    crusader: { cls: "cu", cal: "#ffb347", rdy: "#7dffcf", ink: "#10180f", st: ["#4fe6ff", "#9dffb8", "#ffffff", "#7dbcff"], ac: "#5aa9ff", lb: "#5aa9ff", tx: "#ffffff", keep: function (x, y) { return y > 582; }, draw: function (m, q) {
      return scene(m, q.shape, rect(262, 108, 300, 372, 0), [262, 108, 286, 372], [405, 292, 244]) + T(137, 136, "TIME TO ARRIVAL", 16, m.lb, { w: 600 }) + T(134, 192, "", 62, "#7dffcf", { k: "eta", max: 140, w: 800 }) + T(137, 232, "DISTANCE", 16, m.lb, { w: 600 }) + D(136, 266, 34, m.tx, 16, "#a89f90", { max: 130, w: 600 }) + T(137, 308, "JUMP DONE", 16, m.lb, { w: 600 }) + T(136, 339, "", 28, m.tx, { k: "pct", w: 600 }) +
        T(646, 136, "QTM FUEL", 16, m.lb, { a: "end", w: 600 }) + T(646, 162, "", 21, "#fff", { k: "fuelt", a: "end", w: 600 }) + stack(594, 174, 52, 214, 10, m.ac, "#1b1712", 0, 4) + T(137, 446, "DESTINATION", 15, m.lb, { w: 600, x: DARK }) + T(136, 475, "", 28, "#fff", { k: "dest", max: 500, w: 700, x: DARK }) + route(145, 648, 501, m.ac, 5);
    } }
  };
  function maker(id) { return M[id] || M.std; }
  function html(id, shape) {
    var m = maker(id), h = m.draw(m, { shape: shape });
    return '<svg class="qx-v ' + m.cls + '" viewBox="' + (m.box || "25 5 750 745") + '" role="img" aria-label="Quantum travel">' + h + "</svg>";
  }

  // ---- Live part ----
  // pg: the page's element, with the cockpit page already built in it. Returns {update(d), remove()};
  // d = {eta (s), dist (m), dest, pct (0-100), qfuel (0-100)}, any of them null.
  function create(pg, id, shape) {
    var m = maker(id), ov = document.createElement("div"), was = {}, Q = {};
    // What stays: gauges and switches lower down the page. Everything else is hidden by .qx in the style sheet.
    var kept = [], sf = pg.getBoundingClientRect();
    if (m.keep) [].forEach.call(pg.querySelectorAll("svg *"), function (e) {
      if (e.children.length && e.tagName !== "text" || e.closest("defs,clipPath")) return;
      var r = e.getBoundingClientRect(); if ((r.width || r.height) && m.keep(r.left + r.width / 2 - sf.left + 25, r.top + r.height / 2 - sf.top + 5)) kept.push(e);
    });
    kept.forEach(function (e) { e.setAttribute("data-qk", ""); });
    ov.className = "qx-ov"; ov.innerHTML = html(id, shape); pg.appendChild(ov); pg.classList.add("qx");
    [].forEach.call(ov.querySelectorAll("[data-q]"), function (e) { Q[e.getAttribute("data-q")] = e; });
    [].forEach.call(ov.querySelectorAll("[data-max]"), function (e) { e._z = +e.getAttribute("font-size"); });
    function set(k, v, fn) { if (Q[k] && was[k] !== v) { was[k] = v; fn(Q[k], v); } }
    function text(k, s) {
      set(k, s, function (e) {
        e.textContent = s;
        var box = e.closest("[data-max]"); if (!box) return;
        box.setAttribute("font-size", box._z); var w = box.getComputedTextLength(), max = +box.getAttribute("data-max");
        if (w <= max) return;
        if (box.hasAttribute("data-two") && box._z * max / w < 15 && s.indexOf(" ") > 0) {
          e.innerHTML = two(s).map(function (l, i) { return '<tspan x="' + e.getAttribute("x") + '"' + (i ? ' dy="1.1em"' : "") + ">" + esc(l) + "</tspan>"; }).join("");
          w = Math.max.apply(null, [].map.call(e.children, function (l) { return l.getComputedTextLength(); }));
        }
        box.setAttribute("font-size", f1(Math.min(box._z, box._z * max / w)));
      });
    }
    function update(d) {
      var x = dist(d.dist), nm = d.dest ? String(d.dest) : "--", p = num(d.pct) ? d.pct : null, f = num(d.qfuel) ? clamp(d.qfuel, 0, 100) : null;
      if (id === "esperia") { nm = nm.toUpperCase(); x[1] = x[1].toUpperCase(); }
      text("unit", x[1]); text("dist", x[0]); text("eta", eta(d.eta)); text("dest", nm); if (Q.dest1) { var t = nm.length > 14 || nm.indexOf(" ") > 0 ? two(nm) : [nm, ""]; text("dest1", t[0]); text("dest2", t[1]); }
      text("pct", p === null ? "--" : Math.floor(p) + "%"); text("fuelt", f === null ? "--" : Math.round(f) + "%");
      set("way", p === null, function (e, no) { e.style.display = no ? "none" : ""; });
      set("mark", p === null ? null : f1(p), function (e, v) {
        if (v === null) return; var q = Q.way.getAttribute("data-x").split(" "), X = f1(+q[0] + (q[1] - q[0]) * v / 100), y = e.getAttribute("data-y");
        e.setAttribute("transform", "translate(" + X + " " + y + ")"); Q.run.setAttribute("d", "M" + q[0] + " " + y + "H" + X);
      });
      set("ring", p === null ? 0 : f1(p), function (e, v) { e.setAttribute("stroke-dasharray", v + " 200"); });
      set("slant", f === null ? 0 : f1(f), function (e, v) { e.setAttribute("stroke-dasharray", v + " 200"); e.setAttribute("stroke", v < 20 ? "#ff5b6b" : "url(#qx-gf)"); });
      set("fuel", f === null ? 0 : f1(f), function (e, v) {
        var b = e.getAttribute("data-b").split(" ").map(Number), k = v / 100;
        e.setAttribute("x", b[0]); e.setAttribute("y", b[4] ? b[1] : f1(b[1] + b[3] * (1 - k))); e.setAttribute("width", b[4] ? f1(b[2] * k) : b[2]); e.setAttribute("height", b[4] ? b[3] : f1(b[3] * k));
      });
      set("cells", f !== null && f < 20, function (e, low) { e.setAttribute("fill", low ? (id === "esperia" ? "#ffd640" : id === "mirai" ? "#ffb347" : "#ff5a4a") : e.getAttribute("data-on")); });
    }
    return { id: id, shape: shape, update: update, remove: function () { ov.remove(); pg.classList.remove("qx"); kept.forEach(function (e) { e.removeAttribute("data-qk"); }); } };
  }
  // A maker without a cockpit page (Grey's Market): an empty page for the jump screen to sit on.
  var blank = { html: function () { return ""; }, create: function () { return { update: function () {} }; } };

  return { phase: phase, createJump: createJump, dist: dist, eta: eta, two: two, layer: layer, maker: maker, MAKERS: M, FIXED: FIXED, html: html, create: create, blank: blank, esc: esc };
});
