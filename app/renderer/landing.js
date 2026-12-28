/* Landing screen (user 2026-12-28): with the landing gear down and the ground near, the cockpit-style Ship page shows only the
   landing, in the maker's own frame and with its own landing graphic, larger. Coordinates are panel pixels, as in quantum.js.
   Each maker: ent = height it starts at (ft), c = colours [above 500 ft, below 500, below 50, landed], y = [ground, top] of the
   graphic, draw(m) = the screen, move(Q, y, ft, m) = what moves. data-q names what update() fills in. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"), require("./aopoa.js"), require("./cockpit.js"));
  else root.MFDLanding = factory(root.MFDUnits, root.MFDAopoa, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (U, AO, CK) {
  "use strict";
  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return Math.round(v * 10) / 10; }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ","); }
  var CC = "currentColor";
  // How far up the graphic a height is, 0 (ground) to 1 (where the screen starts): the last 500 ft take the larger part.
  function part(ft, ent) { ft = clamp(ft, 0, ent); return ft <= 500 ? ft / 500 * 0.6 : 0.6 + (ft - 500) / (ent - 500) * 0.4; }
  function yOf(m, ft) { return f1(m.y[0] - (m.y[0] - m.y[1]) * part(ft, m.ent)); }
  function marks(m) { return m.ent === 5000 ? [5000, 2500, 500, 250] : [3000, 1500, 500, 250]; }
  function stage(ft, landed) { return landed ? 3 : ft < 50 ? 2 : ft < 500 ? 1 : 0; }

  // ---- Building blocks. o: {a: anchor, w: weight, k: data-q, max: widest (shrinks to fit), x: more attributes} ----
  function T(x, y, s, z, c, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" style="fill:' + c + ";color:" + c + (o.s || "") + '"' + (o.a ? ' text-anchor="' + o.a + '"' : "") + (o.w ? ' font-weight="' + o.w + '"' : "") + (o.k ? ' data-q="' + o.k + '"' : "") + (o.max ? ' data-max="' + o.max + '"' : "") + (o.x || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, unit, uz, uc, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" style="fill:' + c + ";color:" + c + '"' + (o.a ? ' text-anchor="' + o.a + '"' : "") + (o.w ? ' font-weight="' + o.w + '"' : "") + ' data-max="' + (o.max || 200) + '"' + (o.x || "") + '><tspan data-q="' + k + '"></tspan><tspan dx="' + f1(uz * 0.35) + '" font-size="' + uz + '" style="fill:' + uc + ";color:" + uc + '">' + unit + "</tspan></text>";
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (more || "") + "/>"; }
  function R(x, y, w, h, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || "") + "/>"; }
  // The word LANDING / LANDED on a plate of the maker's shape (d), at the middle x.
  function chip(d, x, y, z, ink, o) { return '<path d="' + d + '" fill="' + CC + '"/>' + T(x, y, "", z, ink, Object.assign({ a: "middle", k: "name" }, o || {})); }
  // Three gear lamps: nose above two mains (or all in a column). Lit green while the gear is down.
  function gear(x, y, r, dx, dy, col) {
    return '<g data-q="lamps">' + (col ? [[0, 0], [0, dy], [0, 2 * dy]] : [[0, 0], [-dx, dy], [dx, dy]]).map(function (p) {
      return '<circle cx="' + (x + p[0]) + '" cy="' + (y + p[1]) + '" r="' + (r + 4) + '" fill="#0008" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5"/><circle cx="' + (x + p[0]) + '" cy="' + (y + p[1]) + '" r="' + r + '" fill="currentColor"/><circle cx="' + (x + p[0]) + '" cy="' + (y + p[1] - r * 0.25) + '" r="' + f1(r * 0.55) + '" fill="#fff" opacity=".45"/>';
    }).join("") + "</g>";
  }
  // Height scale: a tick and number at each mark. side -1: numbers left of x.
  function scale(m, x, z, c, tick, side, extra) {
    var s = side || -1;
    return marks(m).concat(extra || []).map(function (v) { var y = yOf(m, v); return P("M" + x + " " + y + "h" + s * tick, c, 1.5) + T(x + s * (tick + 6), f1(y + z * 0.35), commas(U.mark(v)), z, c, { a: s < 0 ? "end" : "" }); }).join("");
  }
  function hatch(id, x, y, w, h, a, b) { return '<pattern id="' + id + '" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)"><rect width="24" height="24" fill="' + b + '"/><rect width="12" height="24" fill="' + a + '"/></pattern>' + R(x, y, w, h, "url(#" + id + ")"); }
  function ell(x, y, r, more, k) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + f1(r * (k || 0.3)) + '"' + more + "/>"; }
  // A glowing ring coming down a beam of light on to a disc (MISC, Mirai): x, radius of the ring and of the disc.
  function disc(m, x, r, R0, c, lab) {
    var g = m.y[0];
    return '<g fill="none" stroke="' + c + '">' + ell(x, g, R0 * 1.15, ' stroke-opacity=".4" stroke-dasharray="3 9"') + ell(x, g, R0, ' fill="' + c + '" fill-opacity=".07" stroke-width="2"') + ell(x, g, R0 * 0.72, ' stroke-opacity=".35"') +
      P("M" + (x - R0) + " " + g + "h" + f1(R0 * 0.45) + "M" + f1(x + R0 * 0.55) + " " + g + "h" + f1(R0 * 0.45), c, 1, ' stroke-opacity=".5"') + marks(m).map(function (v) { return ell(x, yOf(m, v), r, ' stroke-opacity=".34" stroke-width="1.2"'); }).join("") + "</g>" +
      '<rect data-q="beam" x="' + (x - r) + '" width="' + 2 * r + '" y="0" height="0" fill="currentColor" opacity=".17"/>' + ell(x, g, r, ' fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2"') +
      '<g data-q="mark">' + ell(x, 0, r, ' fill="none" stroke="currentColor" stroke-width="16" opacity=".26"') + ell(x, 0, r, ' fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="5.5"') + ell(x, 0, r, ' fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5"') + "</g>" + T(x, g + R0 * 0.3 + 23, "GROUND", 17, lab, { a: "middle", x: ' letter-spacing="3"' });
  }
  function beam(Q, y, m) { Q.mark.setAttribute("transform", "translate(0 " + y + ")"); if (Q.beam) { Q.beam.setAttribute("y", y); Q.beam.setAttribute("height", f1(Math.max(0, m.y[0] - y))); } }

  // Anvil and Origin have the same five panels. art = the maker's own graphic in the ship's screen.
  function five(m, art) {
    return chip(m.plate, m.px, 146, m.lz + 3, m.ink, { w: 700, x: ' letter-spacing="1.5"' }) + T(648, 146, "", m.lz + 4, m.tx, { k: "hdg", a: "end", w: m.w }) + T(556, 146, "HEADING", m.lz, m.lb, { a: "end" }) + art +
      T(612, 199, "HEIGHT", m.lz - 1, m.lb, { a: "middle" }) + T(612, 219, U.FT(), m.lz - 2, m.sb, { a: "middle" }) + scale(m, 618, m.lz > 15 ? 15 : 12.5, m.tx, 5, -1) + R(622, 236, 20, 322, m.trk, ' stroke="' + m.lb + '" stroke-opacity=".5"') + '<rect data-q="beam" x="622" width="20" y="0" height="0" fill="currentColor"/>' + '<path data-q="mark" d="M616 0l-9 -6v12zM620 0h24" fill="#fff" stroke="#fff" stroke-width="2.5"/>' +
      T(155, 447, U.TOGO(), m.lz, m.lb) + T(152, 524, "", 88, CC, { k: "h", max: 225, w: m.w }) + T(398, 447, "DESCENT", m.lz, m.lb) + N(396, 487, "sink", 34, m.tx, U.FTS(), 14, m.sb, { max: 146, w: m.w }) + T(398, 522, "SPEED", m.lz, m.lb) + N(396, 558, "spd", 30, m.tx, U.MPH(), 14, m.sb, { max: 146, w: m.w }) +
      gear(188, 616, 9, 24, 22) + T(236, 621, "LANDING GEAR", m.lz, m.lb) + T(236, 645, "", m.lz + 5, m.grn, { k: "gearw", w: m.w }) + P("M392 608V646", m.lb, 1, ' stroke-opacity=".35"') + T(420, 621, "VTOL", m.lz, m.lb) + T(420, 645, "", m.lz + 5, m.tx, { k: "vtol", w: m.w });
  }
  function fiveMove(k0, k1) { return function (Q, y, ft, m) { beam(Q, y, m); var p = part(ft, m.ent), Y = f1(k0 - (k0 - k1) * p); Q.craft.setAttribute("transform", "translate(0 " + Y + ")"); if (Q.ray) m.ray(Q.ray, Y); }; }
  var LANDER = '<path d="M19 23L16 32M16 23L19 30M58 22L61 32" stroke="#dfe9ff" stroke-width="2.4" fill="none"/><path d="M11 33h10M56 33h10" stroke="#fff" stroke-width="2.4"/><path d="M0 9L6 7V18L0 17Z" fill="#8fb8ff"/><path d="M4 6L9 1L22 0L27 4L40 5Q53 7 62 12L77 18Q78 19.5 76 20L63 23L46 26H17L6 22Z" fill="url(#ld-og)" stroke="#05070c"/><path d="M6 17L30 18L62 20L76 19.5L63 23L46 26H17L6 22Z" fill="#22314f" opacity=".72"/><path d="M41 6.5Q52 8 61 12.6L48 13.5L39 11Z" fill="#0b1020"/><path d="M43 7.7Q50 8.7 55 10.8L46 9.9Z" fill="#7fa6e8"/><path d="M27 4L24 12M14 1V12" stroke="#5a75a8" stroke-width=".9" fill="none"/><path d="M8 18L33 19.5L24 22.5L8 21.5Z" fill="#a9c2ee"/>';
  // A column of readings: [label, key, size, unit or ""]
  function col(x, m, list, o) { o = o || {}; return list.map(function (q) { return T(x, q[0], q[1], o.lz || 14, m.lb, o.l) + (q[4] ? N(x - 1, q[0] + q[5], q[2], q[3], q[6] || m.tx, q[4], o.uz || 14, m.sb || m.lb, { max: o.max || 124, w: m.w, x: o.nx }) : T(x - 1, q[0] + q[5], "", q[3], q[6] || m.tx, { k: q[2], max: o.max || 124, w: m.w, x: o.nx })); }).join(""); }

  var M = {
    anvil: { cls: "av", ent: 3000, c: ["#5fe8bf", "#ffe14d", "#ff6a3d", "#7dffa0"], y: [558, 240], lb: "#5fe8bf", sb: "#7fb4dc", tx: "#d5fff0", grn: "#9dff5a", trk: "#183b31", ink: "#0f1a14", lz: 14.5, plate: "M152 126H282V154H152Z", px: 217,
      draw: function (m) { return five(m, P("M176 210V380" + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return "M176 " + (380 - i * 17) + "h" + (i % 5 ? 7 : 14); }).join(""), "#7fb4dc", 1.4) + P("M514 210V380" + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return "M514 " + (380 - i * 17) + "h-" + (i % 5 ? 7 : 14); }).join(""), "#7fb4dc", 1.4) +
        '<path data-q="ray" fill="currentColor" opacity=".28"/>' + P("M160 381H530", CC, 3) + P(Array.apply(null, Array(30)).map(function (_, i) { return "M" + (170 + i * 12) + " 384l-9 11"; }).join(""), CC, 2) +
        '<g data-q="craft"><path transform="translate(249 -64) scale(4)" d="M24 0L30 6H46V9H36V13H40V16H30V13H33V9H15V13H18V16H8V13H12V9H2V6H18Z" fill="#eafff8"/></g>'); },
      ray: function (e, y) { e.setAttribute("d", y > 376 ? "" : "M281 " + y + "h40V380h-40zM369 " + y + "h40V380h-40z"); }, move: fiveMove(380, 252) },
    origin: { cls: "og", ent: 3000, c: ["#a9c6fb", "#e9ee3c", "#ff6f61", "#6dffa8"], y: [558, 240], lb: "#c9dcff", sb: "#98a0b2", tx: "#ffffff", grn: "#6dffa8", trk: "#0c0f16", ink: "#0a0b0d", w: 500, lz: 17, plate: "M163 125H290L281 154H154Z", px: 222,
      draw: function (m) { return five(m, '<defs><linearGradient id="ld-og" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8fb0ee"/></linearGradient><linearGradient id="ld-ob" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient></defs>' +
        [[172, 1.8, 0.9], [120, 1.3, 0.65], [62, 1, 0.5]].map(function (q) { return ell(345, 366, q[0], ' fill="#c9dcff" fill-opacity=".05" stroke="#fff" stroke-width="' + q[1] + '" stroke-opacity="' + q[2] + '"', 0.17); }).join("") + '<path data-q="ray" fill="url(#ld-ob)"/>' + ell(345, 366, 120, ' fill="none" stroke="currentColor" stroke-width="7" opacity=".35"', 0.17) + ell(345, 366, 120, ' fill="none" stroke="currentColor" stroke-width="2.4"', 0.17) + '<g data-q="craft"><g transform="translate(244 -88) scale(2.6)">' + LANDER + "</g></g>"); },
      ray: function (e, y) { e.setAttribute("d", y > 360 ? "" : "M290 " + (y - 14) + "H398L465 366H225Z"); }, move: fiveMove(368, 282) },
    aegis: { cls: "ag", ent: 3000, c: ["#8fdbe4", "#f3ee72", "#ff6a4d", "#6fe0a0"], y: [338, 172], lb: "#8fdbe4", tx: "#e4f4f8", draw: function (m) {
      return chip("M184 128H320V158H184Z", 252, 149.5, 18, "#071014", { w: 700, x: ' letter-spacing="2"' }) + '<g opacity=".9">' + P("M262 " + m.y[1] + "V" + m.y[0], "#5f99a4", 1.6) + scale(m, 262, 15, "#8fdbe6", -10, 1).replace(/x="258"/g, 'x="254"').replace(/<text/g, '<text text-anchor="end"') + "</g>" +
        R(196, 362, 408, 26, "#e4f1f3") + T(400, 381.5, "GROUND", 18, "#071014", { a: "middle", w: 700, x: ' letter-spacing="7"' }) + '<path data-q="arrow" d="" fill="currentColor" stroke="currentColor" stroke-width="4"/>' +
        '<g data-q="mark" fill="none" stroke="currentColor"><g transform="translate(400 0)"><circle r="19" stroke-width="7"/><path d="M-19 0H-66M19 0H66M0 -19V-40" stroke-width="7"/></g></g>' +
        T(184, 499, U.TOGO(), 15, m.lb) + T(180, 577, "", 88, CC, { k: "h", max: 200 }) + T(404, 499, "DESCENT", 15, m.lb) + N(402, 536, "sink", 36, m.tx, U.FTS(), 16, m.lb, { max: 134 }) + T(404, 562, "SPEED", 15, m.lb) + N(402, 594, "spd", 30, m.tx, U.MPH(), 15, m.lb, { max: 134 }) +
        '<rect x="546" y="484" width="76" height="112" rx="4" fill="#1b3c44" stroke="#5ea6b0"/>' + T(584, 505, "GEAR", 14, "#cfeef2", { a: "middle" }) + gear(584, 526, 8, 18, 26) + T(584, 586, "", 15, "#fff", { k: "gearw", a: "middle" }) + P("M184 612H620", m.lb, 1, ' stroke-opacity=".4"') + T(184, 638, "VTOL", 14, m.lb) + T(228, 639, "", 18, "#fff", { k: "vtol" }) + T(404, 638, "HEADING", 14, m.lb) + T(478, 639, "", 18, "#fff", { k: "hdg" });
      }, move: function (Q, y) { beam(Q, y, this); var a = y + 28; Q.arrow.setAttribute("d", a > 330 ? "" : "M400 " + a + "V344M400 356l-9 -16h18z"); } },
    rsi: { cls: "rs", ent: 3000, c: ["#a9c4f4", "#ffa23c", "#ff5a48", "#5dffa0"], y: [301, 148], lb: "#cfc9ee", tx: "#ffffff", draw: function (m) {
      var ch = ""; for (var y = 306; y > 150; y -= 17) ch += '<path data-v="' + y + '" d="M376 ' + (y - 9) + "l24 11l24 -11v8l-24 11l-24 -11z" + '"/>';
      return chip("M153 130H271V158H153Z", 212, 150.5, 18, "#15161e", { w: 700, x: ' letter-spacing="1.5"' }) + P("M334 " + m.y[1] + "V" + m.y[0], m.lb, 1.4, ' stroke-opacity=".6"') + scale(m, 334, 14, m.lb, 10, -1) +
        '<g fill="currentColor" data-q="chev">' + ch + "</g>" + '<path d="M252 330H548L572 374H228Z" fill="#fff"/><clipPath id="ld-rs"><path d="M256 333H544L566 371H234Z"/></clipPath><g clip-path="url(#ld-rs)">' + hatch("ld-rh", 228, 330, 344, 46, "#e9e6f7", "#17181f") + '</g><rect x="318" y="336" width="164" height="32" fill="#17181f"/>' + T(400, 360, "GROUND", 22, "#fff", { a: "middle", w: 700, x: ' letter-spacing="4"' }) +
        '<g data-q="mark"><circle cx="400" r="25" fill="#17181f" stroke="currentColor" stroke-width="6"/><path d="M400 -13l12 20l-12 -6l-12 6z" fill="currentColor"/></g>' + T(647, 146, "", 15, "#5dffa0", { k: "gears", a: "end" }) + gear(622, 176, 9, 18, 26) + P("M143 385H657", m.lb, 1.2, ' stroke-opacity=".5"') +
        '<path d="M161 400H461L469 408V481L461 489H161L153 481V408Z" fill="#0d0f15" stroke="' + m.lb + '" stroke-opacity=".45" stroke-width="1.2"/>' + P("M153 418V408L161 400H175M447 400H461L469 408V418M469 471V481L461 489H447M175 489H161L153 481V471", "#fff", 2.2) +
        T(168, 438, U.TOGO().split(" TO ")[0], 14, m.lb) + T(168, 456, "TO GROUND", 14, m.lb) + T(458, 473, "", 76, CC, { k: "h", a: "end", max: 196 }) + T(496, 414, "DESCENT", 13, m.lb) + N(495, 455, "sink", 38, m.tx, U.FTS(), 14, m.lb, { max: 150 }) +
        P("M153 510H647", m.lb, 1, ' stroke-opacity=".3"') + T(153, 536, "SPEED", 13, m.lb) + N(152, 575, "spd", 36, m.tx, U.MPH(), 14, m.lb, { max: 150 }) + T(352, 536, "VTOL", 13, m.lb) + T(351, 573, "", 30, m.tx, { k: "vtol" }) + T(496, 536, "HEADING", 13, m.lb) + T(495, 573, "", 30, m.tx, { k: "hdg" });
      }, move: function (Q, y) { beam(Q, y, this); [].forEach.call(Q.chev.children, function (e) { e.setAttribute("opacity", +e.getAttribute("data-v") > y + 34 ? 1 : 0); }); } },
    misc: { cls: "mi", ent: 5000, c: ["#45e6d6", "#ffb43c", "#ff5a4a", "#8dff7a"], y: [314, 142], lb: "#f4dc9c", tx: "#fffaf0", draw: function (m) {
      return chip("M166 132H288Q292 132 292 136V158Q292 162 288 162H166Q162 162 162 158V136Q162 132 166 132Z", 227, 154, 20, "#0d0f10", { w: 700, x: ' letter-spacing="1.5"' }) + disc(m, 424, 66, 164, "#f4dc9c", "#fffaf0").replace("letter-spacing", 'data-g="1" letter-spacing') + scale(m, 350, 15, m.lb, 12, -1) + T(640, 151, "", 17, "#8dff7a", { k: "gears", a: "end" }) + gear(612, 180, 9, 19, 27) +
        T(162, 444, U.TOGO(), 15, m.lb) + T(157, 532, "", 104, CC, { k: "h", max: 262, w: 600 }) + T(446, 444, "DESCENT", 15, m.lb) + N(445, 486, "sink", 44, m.tx, U.FTS(), 18, m.lb, { max: 192 }) + T(446, 517, "SPEED", 15, m.lb) + N(445, 550, "spd", 32, m.tx, U.MPH(), 16, m.lb, { max: 192 }) + P("M162 566H638", "#9b8c68", 1.2, ' stroke-opacity=".6"') + T(162, 592, "VTOL", 15, m.lb) + T(206, 593, "", 20, m.tx, { k: "vtol" }) + T(446, 592, "HEADING", 15, m.lb) + T(516, 593, "", 20, m.tx, { k: "hdg" });
      }, move: function (Q, y) { beam(Q, y, this); } },
    kruger: { cls: "kr", ent: 3000, c: ["#86f7cf", "#ffbe3d", "#ff5a48", "#a8ff5c"], y: [300, 128], lb: "#b9b590", tx: "#fff3cf", keep: function (x, y) { return y > 372; }, draw: function (m) {
      var h = "", i, d = '<path d="M2 3C16 4 26 8 33 17C40 8 50 4 64 3C50 7 40 13 33 21C26 13 16 7 2 3Z" transform="translate(415 ';
      for (i = 0; i < 8; i++) { var e = d + (290 - i * 23.5) + ') scale(1.75 1.35)" '; h += e + 'fill="#2a312a"/>' + e + 'data-b="' + i + '" fill="currentColor"/>'; }
      return chip("M256 122H352A11.500 11.500 0 0 1 352 145H256A11.500 11.500 0 0 1 256 122Z", 304, 138.5, 13, "#0b0d0a", { x: ' letter-spacing="1.500"' }) + T(242, 204, "", 50, CC, { k: "h", max: 172 }) + T(246, 228, U.TOGO(), 9.5, m.tx) + T(246, 260, "DESCENT", 9.5, m.lb) + N(245, 284, "sink", 20, m.tx, U.FTS(), 11, m.lb, { max: 150 }) + '<g data-q="chev">' + h + "</g>" +
        '<linearGradient id="ld-kr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".5" stop-color="#8a6a38"/><stop offset="1" stop-color="#e8cf95"/></linearGradient><rect x="246" y="327" width="308" height="7" rx="3.5" fill="url(#ld-kr)"/>' + T(400, 352, "GROUND", 13, m.tx, { a: "middle", x: ' letter-spacing="4"' }) +
        T(188, 222, "GEAR", 9.5, m.lb, { a: "middle" }) + T(188, 243, "", 13, "#a8ff5c", { k: "gearw", a: "middle", max: 66 }) + T(612, 222, "VTOL", 9.5, m.lb, { a: "middle" }) + T(612, 243, "", 13, m.tx, { k: "vtol", a: "middle", max: 66 });
      }, move: function (Q, y, ft) { var p = part(ft, this.ent) * 8; [].forEach.call(Q.chev.querySelectorAll("[data-b]"), function (e) { var i = +e.getAttribute("data-b"); e.setAttribute("opacity", i ? f1(clamp(p - i + 0.5, 0, 1)) : 1); }); } },
    argo: { cls: "ar", ent: 5000, c: ["#f5e45a", "#ff8f2e", "#ff4f3d", "#7dff9a"], y: [408, 178], lb: "#a9b0ab", tx: "#f3f1e4", w: 600, draw: function (m) {
      return chip("M160 131H290V155L280 165H160Z", 224, 155, 21, "#1a1d1b", { w: 700, x: ' letter-spacing="1.500"' }) + T(160, 203, U.TOGO(), 16, m.lb) + T(157, 289, "", 80, CC, { k: "h", max: 190, w: 600 }) + T(160, 329, "DESCENT", 15, m.lb) + N(159, 363, "sink", 36, m.tx, U.FTS(), 17, m.lb, { max: 172, w: 600 }) + T(160, 392, "SPEED", 15, m.lb) + N(159, 422, "spd", 30, m.tx, U.MPH(), 16, m.lb, { max: 172, w: 600 }) +
        R(436, 150, 14, 258, "#474f50") + R(590, 150, 14, 258, "#474f50") + scale(m, 430, 16, m.lb, 10, -1) + '<rect data-q="beam" x="436" width="14" y="0" height="0" fill="currentColor"/><rect data-q="beam2" x="590" width="14" y="0" height="0" fill="currentColor"/>' +
        '<g data-q="mark"><path d="M432 0H608V-34L592 -50H448L432 -34Z" fill="currentColor" stroke="#1a1d1b" stroke-width="2.5"/><path d="M498 -36L520 -10L542 -36Z" fill="#1a1d1b"/><path d="M446 -12h36M558 -12h36" stroke="#1a1d1b" stroke-width="4"/></g>' + hatch("ld-ar", 352, 414, 290, 34, "#f5e45a", "#1b1d1a") + '<rect x="434" y="413" width="126" height="36" fill="#262c2e"/>' + T(497, 439, "GROUND", 24, m.tx, { a: "middle", w: 700, x: ' letter-spacing="2"' }) +
        gear(188, 494, 10, 24, 28) + T(236, 499, "LANDING GEAR", 15, m.lb) + T(235, 531, "", 28, "#7dff9a", { k: "gearw", w: 600 }) + T(400, 499, "VTOL", 15, m.lb) + T(399, 531, "", 28, m.tx, { k: "vtol", w: 600 }) + T(530, 499, "HEADING", 15, m.lb) + T(529, 531, "", 28, m.tx, { k: "hdg", w: 600 });
      }, move: function (Q, y) { beam(Q, y, this); Q.beam2.setAttribute("y", y); Q.beam2.setAttribute("height", f1(408 - y)); } },
    gatac: { cls: "gt", ent: 5000, c: ["#74f1ec", "#ffae52", "#ff5b6b", "#8dffb4"], y: [346, 142], lb: "#bdb2ff", tx: "#f7f3ff", draw: function (m) {
      function hx(y, r) { var k = r * 0.24; return "M" + (400 - r) + " " + y + "L" + f1(400 - r * 0.66) + " " + f1(y - k) + "H" + f1(400 + r * 0.66) + "L" + (400 + r) + " " + y + "L" + f1(400 + r * 0.66) + " " + f1(y + k) + "H" + f1(400 - r * 0.66) + "Z"; }
      var r = ""; for (var i = 0; i < 6; i++) { var y = f1(146 + i * 34); r += '<path d="' + hx(y, 92) + '" fill="none" stroke="#4a4290" stroke-width="3"/><path data-v="' + y + '" d="' + hx(y, 92) + '" fill="none" stroke="currentColor" stroke-width="3.500"/>'; }
      return chip("M149 116H237L246 128L237 140H149L140 128Z", 193, 133, 14, "#0f0d26", { w: 600, x: ' letter-spacing="1"' }) + '<path d="' + hx(362, 128) + '" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="3"/><path d="' + hx(362, 88) + '" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".7"/><g data-q="chev">' + r + "</g>" +
        '<path data-q="shaft" d="" stroke="currentColor" stroke-width="8" opacity=".5"/><g data-q="mark"><path d="M366 -34H434L400 6Z" fill="currentColor" stroke="#0f0d26" stroke-width="3"/></g>' + scale(m, 304, 13, m.lb, 8, -1).replace(/<path[^>]*>/g, "") + T(400, 403, "", 1, m.tx) +
        T(140, 184, "DESCENT", 13, m.lb) + N(139, 216, "sink", 29, m.tx, U.FTS(), 13, m.lb, { max: 112, w: 600 }) + T(140, 330, "SPEED", 13, m.lb) + N(139, 361, "spd", 27, m.tx, U.MPH(), 13, m.lb, { max: 112, w: 600 }) + T(660, 142, "GEAR", 13, m.lb, { a: "end" }) + T(660, 168, "", 22, "#8dffb4", { k: "gearw", a: "end", w: 600 }) + gear(628, 196, 9, 21, 27) + T(660, 330, "VTOL", 13, m.lb, { a: "end" }) + T(660, 361, "", 27, m.tx, { k: "vtol", a: "end", w: 600 }) +
        T(400, 427, U.TOGO(), 12.5, m.lb, { a: "middle" }) + T(400, 485, "", 62, CC, { k: "h", a: "middle", max: 186, w: 600 }) + T(141, 542, "HEADING", 13, m.lb) + T(140, 571, "", 26, m.tx, { k: "hdg", w: 500 }) + T(400, 367, "GROUND", 14, m.tx, { a: "middle", w: 600, x: ' letter-spacing="2" style="paint-order:stroke"' }).replace(' style="paint-order:stroke"', "");
      }, move: function (Q, y) { beam(Q, y, this); Q.shaft.setAttribute("d", y > 340 ? "" : "M400 " + y + "V350"); [].forEach.call(Q.chev.querySelectorAll("[data-v]"), function (e) { e.setAttribute("opacity", +e.getAttribute("data-v") > y - 4 ? 1 : 0); }); } },
    outland: { cls: "ol", ent: 3000, c: ["#dcf352", "#dcf352", "#ff5a48", "#74ff8a"], y: [420, 152], lb: "#a9b4b6", tx: "#f4f6f1", draw: function (m) {
      return chip("M136 128H282L270 156H136Z", 204, 148, 17, "#101312") + T(136, 194, U.TOGO(), 12, m.lb) + T(132, 262, "", 66, CC, { k: "h", max: 206 }) + P("M136 284H340", CC, 1, ' stroke-opacity=".5"') + T(136, 312, "DESCENT", 11.5, m.lb) + N(135, 346, "sink", 28, m.tx, U.FTS(), 13, m.lb, { max: 200 }) + T(136, 386, "SPEED", 11.5, m.lb) + N(135, 417, "spd", 25, m.tx, U.MPH(), 13, m.lb, { max: 200 }) +
        '<rect x="432" y="124" width="60" height="326" rx="30" fill="#050707" stroke="#e8eeea" stroke-width="2"/>' + scale(m, 422, 11, m.lb, 9, -1, [100]) + '<path data-q="shaft" d="" stroke="currentColor" stroke-width="13" stroke-linecap="round"/><g data-q="mark" fill="currentColor"><circle cx="462" r="32" opacity=".22"/><circle cx="462" r="23"/><circle cx="462" r="18" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="8"/></g>' +
        hatch("ld-ol", 394, 458, 136, 12, "#f4f6f1", "#14171a") + P("M394 456.500h136", "#f4f6f1", 2.5) + T(462, 489, "GROUND", 14, m.tx, { a: "middle" }) + gear(613, 190, 22, 0, 88, true) + T(613, 432, "", 13, "#74ff8a", { k: "gearw", a: "middle", max: 96 }) + T(148, 565, "VTOL", 13, m.lb) + T(206, 566, "", 18, m.tx, { k: "vtol" }) + T(398, 565, "HEADING", 13, m.lb) + T(494, 566, "", 18, m.tx, { k: "hdg" });
      }, move: function (Q, y) { beam(Q, y, this); Q.shaft.setAttribute("d", y > 410 ? "" : "M462 " + y + "V436"); } },
    aopoa: { cls: "ao", ent: 3000, c: ["#c3f52a", "#c3f52a", "#ff5a48", "#74ff8a"], y: [0, 1], lb: "#4db2ee", tx: "#eafffd", sb: "#8fb0b8", draw: function (m) {
      var I = { x: ' class="ao-i"' }, r = [1500, 500, 400, 300, 200, 100].map(function (v) { return P(AO.trap(1 - part(v, 3000)), "#35e3e0", 1.6, ' opacity=".55"'); }).join("");
      return '<path d="' + AO.trap(0) + '" fill="#052f38"/>' + [0.2, 0.4, 0.6, 0.8].map(function (t) { return '<path d="' + AO.trap(t) + '" fill="#1ea9a5" opacity=".13"/>'; }).join("") + r + '<path d="' + AO.trap(1) + '" fill="currentColor" fill-opacity=".34" stroke="currentColor" stroke-width="2.500"/>' + T(400, 320, "GROUND", 23, m.tx, { a: "middle", w: 600, x: ' letter-spacing="1.500"' }) +
        marks(m).slice(1).map(function (v) { return T(400, f1(494 - 120 * (1 - part(v, 3000)) - 4), commas(U.mark(v)), 13, m.tx, { a: "middle" }); }).join("") + '<g data-q="fr" fill="none"><path stroke="currentColor" stroke-width="17" opacity=".28"/><path stroke="currentColor" stroke-width="7"/><path stroke="#fff" stroke-opacity=".7" stroke-width="1.8"/></g>' +
        chip("M133 140H236L227 168H124Z", 180, 160, 17, "#1c1a00", { x: ' class="ao-i"' }) + T(123, 234, "", 62, CC, { k: "h", max: 114 }) + T(126, 255, U.TOGO(), 13, m.tx) + T(126, 300, "DESCENT", 14, m.lb, I) + N(125, 333, "sink", 31, m.tx, U.FTS(), 14, m.sb, { max: 116 }) + T(126, 376, "SPEED", 14, m.lb, I) + N(125, 407, "spd", 28, m.tx, U.MPH(), 14, m.sb, { max: 112 }) +
        T(618, 157, "GEAR", 15, m.lb, { a: "middle", x: ' class="ao-i"' }) + gear(604, 200, 15, 0, 58, true).replace(/cx="604" cy="258"/g, 'cx="613" cy="258"').replace(/cx="604" cy="316"/g, 'cx="622" cy="316"').replace(/cx="604" cy="254.25"/g, 'cx="613" cy="254.25"').replace(/cx="604" cy="312.25"/g, 'cx="622" cy="312.25"') + T(630, 368, "", 22, "#74ff8a", { k: "gearw", a: "middle" }) + T(634, 416, "VTOL", 14, m.lb, { a: "middle", x: ' class="ao-i"' }) + T(637, 446, "", 25, m.tx, { k: "vtol", a: "middle" }) + T(126, 560, "HEADING", 15, m.lb, I) + T(206, 562, "", 25, m.tx, { k: "hdg" });
      }, move: function (Q, y, ft) { var d = AO.trap(1 - part(ft, 3000)); [].forEach.call(Q.fr.children, function (e) { e.setAttribute("d", d); }); } },
    mirai: { cls: "mr", ent: 3000, c: ["#a5f7e6", "#a5f7e6", "#ff5f6e", "#8dff9d"], y: [366, 128], lb: "#bccaff", tx: "#f3f6f2", w: 600, keep: function (x, y) { return y > 506; }, draw: function (m) {
      return disc(m, 422, 70, 152, "#bccaff", m.tx) + scale(m, 504, 15, "#e6ecff", 14, 1) + chip("M134 124H262V152H134Z", 198, 144, 16, "#0b0c0e") + T(130, 220, "", 74, CC, { k: "h", max: 136, w: 600 }) + T(134, 242, U.TOGO(), 14, m.tx) + T(134, 290, "DESCENT", 14, m.lb) + N(133, 323, "sink", 32, m.tx, U.FTS(), 14, m.lb, { max: 124, w: 600 }) + T(134, 366, "SPEED", 14, m.lb) + N(133, 397, "spd", 28, m.tx, U.MPH(), 14, m.lb, { max: 124, w: 600 }) +
        T(632, 143, "GEAR", 14, m.lb, { a: "middle" }) + gear(632, 178, 13, 0, 48, true) + T(632, 320, "", 20, "#8dff9d", { k: "gearw", a: "middle", w: 600 }) + P("M134 452H666", m.lb, 1, ' stroke-opacity=".35"') + T(134, 482, "VTOL", 14, m.lb) + T(180, 484, "", 22, m.tx, { k: "vtol", w: 600 }) + T(422, 482, "HEADING", 14, m.lb) + T(494, 484, "", 22, m.tx, { k: "hdg", w: 600 });
      }, move: function (Q, y) { beam(Q, y, this); } },
    banu: { cls: "bn", ent: 3000, c: ["#e2fb62", "#e2fb62", "#ff2440", "#74ff8a"], y: [532, 164], lb: "#ff7a50", tx: "#fff3df", w: 700, draw: function (m) {
      var hx = "M-52 0L-30 -34H30L52 0L30 34H-30Z", t = [100, 200, 300, 400].map(function (v) { return P("M452 " + yOf(m, v) + "h24", "#d0936a", 1.3, ' stroke-opacity=".6"'); }).join("");
      return R(428, 126, 72, 408, "#38110a", ' fill-opacity=".65"') + P("M428 126V534M500 126V534", "#d0936a", 1.8) + t + scale(m, 422, 16, m.tx, 9, -1) + '<rect data-q="beam" x="429" width="70" y="0" height="0" fill="currentColor" opacity=".3"/>' + P("M352 537H532", CC, 8) + T(452, 570, "GROUND", 23, m.tx, { a: "middle", w: 700, x: ' letter-spacing="2"' }) +
        '<g data-q="mark"><g transform="translate(464 -22) scale(.78)"><path d="' + hx + '" fill="#141006"/><path d="' + hx + '" fill="currentColor" fill-opacity=".38" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M-16 -9L0 9L16 -9" fill="none" stroke="#fff" stroke-width="6"/></g></g>' +
        T(128, 128, "HEIGHT " + U.FT(), 13.5, m.lb) + T(127, 188, "", 60, CC, { k: "h", max: 122, w: 700 }) + T(130, 234, "DESCENT", 13.5, m.lb) + N(129, 264, "sink", 28, m.tx, U.FTS(), 13, m.lb, { max: 100, w: 700 }) + T(130, 312, "SPEED", 13.5, m.lb) + N(129, 341, "spd", 26, m.tx, U.MPH(), 13, m.lb, { max: 86, w: 700 }) + T(130, 466, "HEADING", 13, m.lb) + T(129, 501, "", 26, m.tx, { k: "hdg", w: 700, max: 84 }) +
        T(664, 128, "GEAR", 13.5, m.lb, { a: "end" }) + gear(644, 162, 14, 0, 52, true) + T(664, 312, "", 21, "#74ff8a", { k: "gearw", a: "end", w: 700 }) + T(604, 466, "VTOL", 13, m.lb) + T(603, 501, "", 28, m.tx, { k: "vtol", w: 700 }) + chip("M330 116H446V146H330Z".replace(/446/g, "416").replace(/330/g, "300"), 358, 138, 18, "#141006", { w: 700 });
      }, move: function (Q, y) { beam(Q, y, this); } },
    esperia: { cls: "es", ent: 3000, c: ["#ff1a1c", "#ff1a1c", "#ffd640", "#7dff8a"], y: [398, 142], lb: "#ff4f45", sb: "#b86f6d", tx: "#ff7a70", draw: function (m) {
      var K = ' stroke="#ff9db4" stroke-width=".8"', w = function (v) { return 7 + part(v, 3000) * 60; };
      return '<path d="M' + (400 - w(3000)) + " 142L400 116L" + (400 + w(3000)) + ' 142L407 398H393Z" fill="#33060a" fill-opacity=".9" stroke="#ff9db4"/>' + marks(m).slice(1).concat([400, 300, 100]).map(function (v) { return P("M" + f1(400 - w(v)) + " " + yOf(m, v) + "H" + f1(400 + w(v)), "#ff3a34", 1.2, ' opacity=".7"'); }).join("") + scale(m, 474, 14.5, m.tx, 8, 1) +
        '<path data-q="blade" d="" fill="currentColor" opacity=".6"/><g data-q="edge"><path stroke="currentColor" stroke-width="15" opacity=".35"/><path stroke="#ff9db4" stroke-width="8.500"/><path stroke="currentColor" stroke-width="7"/></g><g data-q="mark"><path d="M386 -30h28l-14 19z" fill="currentColor" stroke="#ff9db4"/></g>' + P("M320 402H480", CC, 7) + T(312, 408, "GROUND", 17, m.lb, { a: "end", w: 700 }) +
        '<g transform="skewY(-9)">' + T(133, 163, "HEIGHT " + U.FT(), 15, m.lb, { w: 600 }) + T(130, 222, "", 66, CC, { k: "h", max: 160, w: 700, x: K }) + T(133, 266, "DESCENT", 15, m.lb, { w: 600 }) + N(132, 299, "sink", 32, m.lb, U.FTS(), 14, m.sb, { max: 124, w: 700 }) + T(133, 520, "SPEED", 13, m.sb) + N(132, 546, "spd", 25, m.lb, U.MPH(), 13, m.sb, { w: 600 }) + "</g>" +
        '<g transform="skewY(9)">' + T(612, 31, "GEAR", 15, m.lb, { a: "middle", w: 600 }) + gear(612, 68, 14, 0, 54, true) + T(612, 224, "", 22, "#ff4f45", { k: "gearw", a: "middle", w: 700 }) + T(668, 393, "VTOL", 13, m.sb, { a: "end" }) + T(668, 420, "", 25, m.lb, { k: "vtol", a: "end", w: 600 }) + "</g>" +
        T(400, 463, "HEADING", 16, m.lb, { a: "middle", w: 600 }) + T(400, 503, "", 38, m.lb, { k: "hdg", a: "middle", max: 140, w: 700 }) + T(400, 558, "", 19, CC, { k: "name", a: "middle", w: 700, max: 92 });
      }, move: function (Q, y, ft) { beam(Q, y, this); var w = 7 + part(ft, 3000) * 60; Q.blade.setAttribute("d", "M" + f1(400 - w) + " " + y + "H" + f1(400 + w) + "L407 398H393Z"); [].forEach.call(Q.edge.children, function (e) { e.setAttribute("d", "M" + f1(400 - w - 10) + " " + y + "H" + f1(400 + w + 10)); }); } },
    crusader: { cls: "cu", ent: 3000, c: ["#7dffcf", "#ffb347", "#ff5a48", "#8dff9a"], y: [474, 262], lb: "#5aa9ff", sb: "#a89f90", tx: "#ffffff", w: 600, keep: function (x, y) { return y > 582; }, draw: function (m) {
      // Here the ground moves: y is turned round in move().
      function gy(v) { return f1(236 + part(v, 3000) * 226); }
      return chip("M141 124H259Q263 124 263 128V150Q263 154 259 154H141Q137 154 137 150V128Q137 124 141 124Z", 200, 146, 19, "#10180f", { w: 800 }) + T(133, 230, "", 84, CC, { k: "h", max: 148, w: 800 }) + T(137, 254, U.TOGO(), 15, m.tx, { w: 600 }) + T(137, 304, "DESCENT", 16, m.lb, { w: 600 }) + N(136, 340, "sink", 36, m.tx, U.FTS(), 16, m.sb, { max: 140, w: 600 }) + T(137, 384, "SPEED", 16, m.lb, { w: 600 }) + N(136, 418, "spd", 32, m.tx, U.MPH(), 16, m.sb, { max: 140, w: 600 }) + T(137, 462, "HEADING", 16, m.lb, { w: 600 }) + T(136, 493, "", 28, m.tx, { k: "hdg", w: 600 }) +
        '<clipPath id="ld-cu"><rect x="340" y="122" width="214" height="376" rx="8"/></clipPath><rect x="340" y="122" width="214" height="376" rx="8" fill="#12161c"/>' + P("M447 236V498", m.lb, 1.5, ' stroke-dasharray="3 6" opacity=".7"') + '<g clip-path="url(#ld-cu)"><g data-q="gnd">' + hatch("ld-ch", 340, 0, 214, 420, "#c9b68f", "#1b1712") + R(340, 0, 214, 40, "#12161c") + R(340, 0, 214, 8, CC) + T(447, 32, "GROUND", 22, m.tx, { a: "middle", w: 800 }) + '</g></g><rect x="340" y="122" width="214" height="376" rx="8" fill="none" stroke="' + m.lb + '" stroke-width="1.8"/>' +
        marks(m).concat([100]).map(function (v) { return P("M332 " + gy(v) + "h12", m.lb, 1.8) + T(327, gy(v) + 5, commas(U.mark(v)), 15, m.tx, { a: "end" }); }).join("") + '<g transform="translate(-900.5 -222) scale(2.7)" fill="none" stroke="#fff"><path d="M464 151H488L493 159H505L510 151H534" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="499" cy="149" r="7" fill="#12161c" stroke-width="3.500"/><path d="M486 156V167M512 156V167" stroke-width="3"/><path d="M481 168H491M507 168H517" stroke-width="3"/></g>' +
        T(612, 136, "GEAR", 16, m.lb, { a: "middle", w: 600 }) + gear(612, 176, 16, 0, 60, true) + T(612, 348, "", 24, "#8dff9a", { k: "gearw", a: "middle", w: 800 }) + T(612, 398, "VTOL", 16, m.lb, { a: "middle", w: 600 }) + T(612, 430, "", 28, m.tx, { k: "vtol", a: "middle", w: 600 });
      }, move: function (Q, y, ft) { Q.gnd.setAttribute("transform", "translate(0 " + f1(236 + part(ft, 3000) * 226) + ")"); } },
    std: { cls: "qx-stdv", box: "140 118 520 552", ent: 3000, c: ["var(--acc)", "var(--warn)", "var(--bad)", "#7dffa0"], y: [366, 158], lb: "var(--dim)", tx: "var(--text)", w: 700, draw: function (m) {
      return '<rect x="142" y="120" width="516" height="548" rx="6" fill="var(--panel)" stroke="var(--line)" stroke-width="2"/>' + chip("M160 134H284V162H160Z", 222, 154.5, 18, "#0a0f14", { w: 700 }) + disc(m, 434, 62, 122, "var(--acc)", m.tx).replace(/<text[^>]*>GROUND<\/text>/, "") + scale(m, 364, 15, m.lb, 10, -1) + T(612, 150, "GEAR", 15, m.lb, { a: "middle" }) + gear(612, 184, 12, 0, 44, true) + T(612, 314, "", 20, "#7dffa0", { k: "gearw", a: "middle", w: 700 }) + P("M158 424H642", "var(--line)", 2) +
        T(160, 454, U.TOGO(), 15, m.lb) + T(156, 540, "", 96, CC, { k: "h", max: 246, w: 700 }) + T(436, 454, "DESCENT", 15, m.lb) + N(435, 492, "sink", 38, m.tx, U.FTS(), 18, m.lb, { w: 700 }) + T(436, 524, "SPEED", 15, m.lb) + N(435, 558, "spd", 32, m.tx, U.MPH(), 17, m.lb, { w: 700 }) + P("M158 582H642", "var(--line)", 2) + T(160, 622, "VTOL", 15, m.lb) + T(210, 624, "", 24, m.tx, { k: "vtol", w: 700 }) + T(436, 622, "HEADING", 15, m.lb) + T(518, 624, "", 24, m.tx, { k: "hdg", w: 700 });
      }, move: function (Q, y) { beam(Q, y, this); } }
  };
  function html(id) { var m = M[id] || M.std; return '<svg class="qx-v ' + m.cls + '" viewBox="' + (m.box || "25 5 750 745") + '" role="img" aria-label="Landing">' + m.draw(m) + "</svg>"; }

  // ---- When to show it ----
  // Gear down (or on its way) and nearer to the ground than the maker's height. After touchdown LANDED stays up for 5 s, then the
  // normal page comes back and stays through the next take-off: the screen is ready again once the gear has been up, the ship has
  // been above that height, or there is no ground near (user 2026-12-28).
  var HOLD = 5000;
  function ent(id) { return (M[id] || M.std).ent; }
  function createWatch() {
    var on = false, ready = true, since = null, who = null;
    // s = S.ship. Returns {on, landed, ft}
    function push(s, id, now) {
      var g = CK.ground(s), e = ent(id), down = s.gear === "deployed" || s.gear === "deploying", landed = g.state === "landed";
      if (s.name !== who) { who = s.name; on = false; ready = true; since = null; } // another ship
      // A ship that doesn't say whether it has landed: standing still right above the ground counts, for hiding the screen only.
      var rest = landed || (typeof s.landed !== "boolean" && g.ft !== null && g.ft < CK.LOW && num(s.speed) && Math.abs(s.speed) < 0.1);
      if (!down || (!landed && (g.ft === null || g.ft >= e * 1.08))) { on = false; ready = true; since = null; }
      else if (rest) {
        if (!on) ready = false; // sat down before the screen came up, or already parked
        else { if (since === null) since = now; if (now - since >= HOLD) { on = false; ready = false; since = null; } }
      } else { since = null; if (ready && g.ft < e) on = true; }
      return { on: on, landed: on && landed, ft: landed ? 0 : g.ft };
    }
    return { push: push };
  }

  // ---- Live part ----
  // pg: the page's element, with the cockpit page already built in it. Returns {update(d), remove()};
  // d = {ft, landed, vs (ft/s, minus = down, or null), spd (as shown, or null), gear, vtol, hdg}
  function create(pg, id) {
    var m = M[id] || M.std, ov = document.createElement("div"), Q = {}, all = {}, was = {}, kept = [], raf = 0, g = CK.glide(), sf = pg.getBoundingClientRect();
    if (m.keep) [].forEach.call(pg.querySelectorAll("svg *"), function (e) {
      if (e.children.length && e.tagName !== "text" || e.closest("defs,clipPath")) return;
      var r = e.getBoundingClientRect(); if ((r.width || r.height) && m.keep(r.left + r.width / 2 - sf.left + 25, r.top + r.height / 2 - sf.top + 5)) kept.push(e);
    });
    kept.forEach(function (e) { e.setAttribute("data-qk", ""); });
    ov.className = "qx-ov"; ov.innerHTML = html(id); pg.appendChild(ov); pg.classList.add("qx", "ld");
    var svg = ov.firstChild;
    [].forEach.call(ov.querySelectorAll("[data-q]"), function (e) { var k = e.getAttribute("data-q"); Q[k] = e; (all[k] = all[k] || []).push(e); });
    [].forEach.call(ov.querySelectorAll("[data-max]"), function (e) { e._z = +e.getAttribute("font-size"); });
    function each(k, fn) { (all[k] || []).forEach(fn); }
    function set(k, v, fn) { if (was[k] !== v) { was[k] = v; fn(v); } } // only touch the page when something changed
    function text(k, s) {
      set("t:" + k, s, function () { each(k, function (e) {
        e.textContent = s; var b = e.closest("[data-max]"); if (!b) return;
        b.setAttribute("font-size", b._z); var w = b.getComputedTextLength(), x = +b.getAttribute("data-max"); if (w > x) b.setAttribute("font-size", f1(b._z * x / w));
      }); });
    }
    function frame() {
      raf = 0; if (!ov.isConnected) return;
      var busy = CK.step(g, performance.now()), ft = g.val || 0, y = yOf(m, ft);
      set("y", y + "|" + f1(part(ft, m.ent) * 500), function () { m.move(Q, y, ft, m); });
      if (busy) raf = requestAnimationFrame(frame);
    }
    function update(d) {
      var ft = d.landed ? 0 : num(d.ft) ? d.ft : 0, down = d.gear === "deployed", vs = num(d.vs) ? d.vs : null, warn = m === M.esperia ? "#ffd640" : "#ffb43c";
      set("c", m.c[stage(ft, d.landed)], function (c) { svg.style.color = c; });
      text("name", d.landed ? "LANDED" : "LANDING"); text("h", commas(U.h(ft)));
      text("sink", vs === null ? "--" : (vs < -0.5 ? "\u25BC" : vs > 0.5 ? "\u25B2" : "") + commas(Math.abs(U.h(vs)))); text("spd", num(d.spd) ? commas(Math.abs(d.spd)) : "--");
      text("gears", down ? "GEAR DOWN" : "GEAR MOVING"); text("gearw", down ? "DOWN" : "MOVING"); text("vtol", d.vtol ? "ON" : "OFF"); text("hdg", d.hdg || "--");
      set("gear", down, function () {
        [].concat(all.gears || [], all.gearw || []).forEach(function (e) { if (!e._c) e._c = e.style.fill; e.style.fill = e.style.color = down ? e._c : warn; });
        each("lamps", function (e) { e.style.color = down ? m === M.esperia ? "#ff2a35" : "#6dff8f" : warn; });
      });
      CK.aim(g, ft, performance.now()); if (!raf) raf = requestAnimationFrame(frame);
    }
    return { id: id, update: update, remove: function () { ov.remove(); pg.classList.remove("qx", "ld"); kept.forEach(function (e) { e.removeAttribute("data-qk"); }); } };
  }
  return { create: create, html: html, part: part, stage: stage, ent: ent, createWatch: createWatch, HOLD: HOLD, MAKERS: M };
});
