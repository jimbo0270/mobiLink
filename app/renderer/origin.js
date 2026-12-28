/* Origin Ship page: black glass (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "origin" in config.json.
   The cabin and glass panels are one picture (img/origin-panel.png, made by tools/make-origin-panel.js). On top, built once
   and then updated (see cockpit.js): the ship with its shields in one SVG, everything that moves often in another, so the
   ship's soft shading isn't redrawn with every reading.
   - GROUND: below 500 ft a yellow number, the descent rate and a ship coming down a beam onto a ring-lit pad; red below
     50 ft; LANDED once the game says so.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDOrigin = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var ICE = "#c9dcff", W = "#ffffff", GREY = "#aaa7a2", YEL = "#e9ee3c", AMB = "#ffae3d", RED = "#ff4a7d", LOW = "#ff6f61", GRN = "#4fe0a4", INK = "#0a0b0d";
  var ZONE = { hi: "ice", z1: "yel", z2: "amb", z3: "red" };
  function f1(v) { return Math.round(v * 10) / 10; }
  function commas(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ","); }
  function join(a, b, fn) { for (var s = "", i = a; i < b; i++) s += fn(i); return s; }

  // ---- Readings to text ----
  function feet(m) { // from metres: "47,391", "328K" from 100,000 ft, "---" without a sensible reading
    if (!num(m) || Math.abs(m * U_.k()) >= 1e7) return "---";
    var v = Math.round(m * U_.k());
    return Math.abs(v) < 100000 ? commas(v) : Math.round(v / 1000) + "K";
  }
  function pct(p) { return num(p) ? String(Math.round(clamp(p, 0, 100))) : "--"; }
  function rate(ms, gap) { if (!num(ms)) return "---"; var v = Math.round(Math.abs(ms * U_.k())); return (v < 1 ? "" : (ms < 0 ? "\u25BC" : "\u25B2") + (gap || "")) + commas(v); }

  // ---- Scales ----
  var AY0 = 508, AY1 = 246, GY0 = 382, GY5 = 297, GX0 = 190, GX1 = 342, BX0 = 230, BX1 = 566, PADX = 203, FN = 10;
  function altY(ft) { return f1(AY0 - clamp((Math.log(Math.max(ft, 10)) / Math.LN10 - 1) / 5, 0, 1) * (AY0 - AY1)); }
  function groundY(ft) { return f1(GY0 - clamp(ft, 0, 500) / 500 * (GY0 - GY5)); }
  function gX(g) { return f1(GX0 + (GX1 - GX0) * clamp(Math.abs(g), 0, G.G_MAX) / G.G_MAX); }
  function lit(p, n) { return num(p) && p > 0 ? Math.max(1, Math.round(clamp(p, 0, 100) / 100 * n)) : 0; }

  // ---- Shields: a glass arc per face, lit from the middle outwards ----
  var CX = 392, CY = 290, SHIP = 0.44, HALF = 35, MID = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { a *= Math.PI / 180; return f1(CX + r * Math.sin(a)) + " " + f1(CY - r * Math.cos(a)); }
  function arc(r, face, level) { var q = HALF * clamp(level, 0, 100) / 100; return q ? "M" + pt(r, MID[face] - q) + "A" + r + " " + r + " 0 0 1 " + pt(r, MID[face] + q) : ""; }
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '"' + (more || "") + "/>"; }
  function para(x, y, w, h, k) { return "M" + (x + k) + " " + y + "H" + (x + w) + "L" + (x + w - k) + " " + (y + h) + "H" + x + "Z"; }
  function lamp(x, y, w, h) { var c = f1(h * 0.42); return "M" + x + " " + (y + h / 2) + "L" + f1(x + c) + " " + y + "H" + f1(x + w - c) + "L" + (x + w) + " " + (y + h / 2) + "L" + f1(x + w - c) + " " + (y + h) + "H" + f1(x + c) + "Z"; }
  function pill(x, i) { var y = f1(541 - i * 10.4); return "M" + (x + 4) + " " + y + "H" + (x + 52) + "Q" + (x + 54.5) + " " + y + " " + (x + 54) + " " + f1(y + 2) + "L" + (x + 52.5) + " " + f1(y + 6) + "Q" + (x + 52) + " " + f1(y + 7.5) + " " + (x + 50) + " " + f1(y + 7.5) + "H" + (x + 2) + "Q" + (x - 0.5) + " " + f1(y + 7.5) + " " + x + " " + f1(y + 5.5) + "L" + (x + 1.5) + " " + f1(y + 1.5) + "Q" + (x + 2) + " " + y + " " + (x + 4) + " " + y + "Z"; }
  function grad(id, stops, more) { return '<linearGradient id="' + id + '" ' + (more || 'x1="0" y1="0" x2="0" y2="1"') + ">" + stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] !== undefined ? ' stop-opacity="' + s[2] + '"' : "") + "/>"; }).join("") + "</linearGradient>"; }

  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];
  var FUELS = [["fuel", 424, "HYDRO"], ["qfuel", 490, "QTM"]];
  var PILL = 'x1="0" y1="541" x2="0" y2="551.4" gradientUnits="userSpaceOnUse" spreadMethod="repeat"'; // one shade per pill
  var BOOST = "M238 130H566L558 144H230Z";
  // The ship on the landing display, seen from the side: thick hull, canopy, two legs (user 2026-12-24). Feet at y 33.
  var LANDER = '<path d="M19 23L16 32M16 23L19 30M58 22L61 32" stroke="#dfe9ff" stroke-width="2.4" fill="none"/><path d="M11 33h10M56 33h10" stroke="#fff" stroke-width="2.4"/>' +
    '<path d="M0 9L6 7V18L0 17Z" fill="#8fb8ff"/><path d="M4 6L9 1L22 0L27 4L40 5Q53 7 62 12L77 18Q78 19.5 76 20L63 23L46 26H17L6 22Z" fill="url(#og-lnd)" stroke="#05070c"/>' +
    '<path d="M6 17L30 18L62 20L76 19.5L63 23L46 26H17L6 22Z" fill="#22314f" opacity=".72"/><path d="M41 6.5Q52 8 61 12.6L48 13.5L39 11Z" fill="#0b1020"/><path d="M43 7.7Q50 8.7 55 10.8L46 9.9Z" fill="#7fa6e8"/>' +
    '<path d="M27 4L24 12M14 1V12" stroke="#5a75a8" stroke-width=".9" fill="none"/><path d="M8 18L33 19.5L24 22.5L8 21.5Z" fill="#a9c2ee"/>';

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="og og-ship" viewBox="25 5 750 745" aria-hidden="true"><defs>' + grad("og-shp", [[0, "#ffffff"], [0.45, "#d3e1ff"], [0.78, "#a3bff5"], [1, "#7a9ee2"]]) +
      '<filter id="og-b3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3"/></filter><filter id="og-b7" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>' +
      '<clipPath id="og-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath><clipPath id="og-in"><path data-k="shipc"' + tr + '/></clipPath></defs>';
    h += Object.keys(MID).map(function (f) {
      return '<g data-k="sh_' + f + '" fill="none" stroke-linecap="round">' + P(arc(104, f, 100), ICE, 9, ' stroke-opacity=".16"') + '<path data-k="gl_' + f + '" stroke-width="12" opacity=".5" filter="url(#og-b3)"/><path data-k="on_' + f + '" stroke-width="9" stroke-opacity=".62"/><path data-k="rim_' + f + '" stroke="#fff" stroke-width="1.8" opacity=".95"/></g>';
    }).join("");
    h += '<path data-k="ship0"' + tr + ' fill="' + ICE + '" fill-opacity=".12" stroke="' + ICE + '" stroke-opacity=".6" stroke-width="2.2"/><g clip-path="url(#og-lit)"><path data-k="shipg"' + tr + ' filter="url(#og-b7)" opacity=".65"/><path data-k="ship1"' + tr + '/>' +
      '<g clip-path="url(#og-in)"><path data-k="shipe"' + tr + ' fill="none" stroke="#1d3a78" stroke-width="16" filter="url(#og-b3)" opacity=".2"/><path d="M392 180H502V400H392Z" fill="#0c1a3a" opacity=".13"/><path d="M392 210V370" stroke="#fff" stroke-width="6" opacity=".22" filter="url(#og-b3)"/></g>' +
      '<path data-k="shipl"' + tr + ' fill="none" stroke="#fff" stroke-width="3.2"/></g><g data-k="gear"></g>';
    return h + "</svg>";
  }

  function liveLayer() {
    var h = '<svg class="og" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs>' + grad("og-ice", [[0, "#ffffff"], [0.5, "#dbe7ff"], [1, "#a9c6fb"]]) + grad("og-pil", [[0, "#ffffff"], [0.36, "#dbe7ff"], [0.72, "#a9c6fb"], [1, "#a9c6fb"]], PILL) + grad("og-hot", [[0, "#ffb0c8"], [0.72, RED], [1, RED]], PILL) +
      grad("og-bst", [[0, RED], [0.12, RED], [0.2, "#9fc0ff"], [0.85, "#e4eeff"], [1, GRN]], 'x1="230" y1="0" x2="566" y2="0" gradientUnits="userSpaceOnUse"') + grad("og-lnd", [[0, "#ffffff"], [0.45, "#d3e2ff"], [1, "#5f7fb8"]]) +
      [["ice", ICE, "#6f93d6"], ["yel", YEL, "#7d8018"], ["amb", AMB, "#8a5512"], ["red", RED, "#8f1f45"]].map(function (g) { return grad("og-a-" + g[0], [[0, g[1]], [1, g[2]]]); }).join("") +
      grad("og-bm1", [[0, YEL, 0.45], [1, ICE, 0.05]]) + grad("og-bm2", [[0, LOW, 0.5], [1, ICE, 0.05]]) + '<clipPath id="og-bc"><rect data-k="bst" x="200" y="100" width="0" height="80"/></clipPath></defs>';
    // Boost
    h += T(162, 144, "BOOST", 20, W, "", "bstn", ' letter-spacing="1.5"') + '<path d="' + BOOST + '" fill="#000" fill-opacity=".7" stroke="' + ICE + '" stroke-opacity=".35"/>' + P("M279 126v3M279 145v3", RED, 2) + P("M316 147v3M398 147v3M480 147v3", GREY, 1.2) +
      '<g clip-path="url(#og-bc)"><path d="' + BOOST + '" fill="none" stroke="url(#og-bst)" stroke-width="7" opacity=".25"/><path d="' + BOOST + '" fill="url(#og-bst)"/><path d="M240 132H564L562 136H238Z" fill="#fff" opacity=".45"/></g>' + T(642, 146, "", 25, W, "end", "bstt");
    // Hull
    h += '<g data-k="orn">' + P("M546 178L520 214V246", ICE, 1, ' stroke-opacity=".32"') + P("M546 190L528 216V240", ICE, 1, ' stroke-opacity=".18"') + "</g>" + T(541, 192, "", 15, ICE, "end", "note1") + T(541, 209, "", 15, ICE, "end", "note2") +
      T(541, 369, "HULL", 17, ICE, "end", "", ' letter-spacing="1.5"') + '<text x="541" y="398" text-anchor="end" font-size="37" fill="' + W + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="20" fill="' + ICE + '">%</tspan></text>';
    // Height above ground
    h += T(199, 192, "GROUND", 18, ICE, "middle", "gndn", ' letter-spacing="1.5"') + '<path data-k="gndb" stroke-width="1.2" d=""/>' + T(199, 223.5, "", 25, W, "middle", "gndt") + T(199, 251, "", 14.5, GREY, "middle", "gnds") +
      '<g data-k="gndg">' + [[46, 12, 1.6, 0.9], [31, 8, 1.2, 0.7], [15, 4, 1, 0.6]].map(function (q) { return '<ellipse cx="' + PADX + '" cy="382" rx="' + q[0] + '" ry="' + q[1] + '" fill="' + ICE + '" fill-opacity=".08" stroke="' + W + '" stroke-width="' + q[2] + '" stroke-opacity="' + q[3] + '"/>'; }).join("") +
      P("M155 297V382M149 297h6M149 314h6M149 331h6M149 348h6M149 365h6", GREY, 1.1) + T(148, 292, U_.mark(500), 12.5, GREY) + "</g>" +
      '<g data-k="gndf">' + P("M190 300L199 291L208 300M190 308L199 299L208 308", ICE, 2) + T(199, 332, "ABOVE " + U_.mark(500), 15, ICE, "middle", "", ' letter-spacing=".6"') + "</g>" +
      '<g data-k="gndm"><ellipse cx="' + PADX + '" cy="382" rx="46" ry="12" fill="none" stroke="' + ICE + '" stroke-width="5" opacity=".25"/><g data-k="gndp"><path data-k="beam" d=""/><ellipse data-k="ring" class="og-ring" cx="' + PADX + '" cy="382" rx="53" ry="14" fill="none" stroke-width="2"/><rect data-k="gndk" x="149" width="10" height="3" y="380"/></g><g data-k="lander">' + LANDER + "</g></g>";
    // Speed, G-load
    h += T(155, 446, "SPEED", 18, ICE, "", "", ' letter-spacing="1.5"') + '<text x="155" y="501" font-size="62" font-weight="400" fill="' + W + '"><tspan data-k="spdt"></tspan><tspan dx="9" font-size="19" font-weight="500" fill="' + GREY + '" letter-spacing="1">' + U_.MPH() + '</tspan></text>' + P("M155 519H372L380 510H410", ICE, 1, ' stroke-opacity=".4"') +
      T(410, 445, "", 14.5, GRN, "end", "fuelr", ' letter-spacing=".4"') + T(410, 463, "", 14.5, GRN, "end", "qfuelr", ' letter-spacing=".4"') +
      T(155, 556, "G", 22, ICE) + '<rect x="190" y="544" width="152" height="8" rx="4" fill="#000" fill-opacity=".8" stroke="' + ICE + '" stroke-opacity=".3"/>' + P("M" + gX(5) + " 555.5H" + gX(9), YEL, 2) + P("M" + gX(9) + " 555.5H342", RED, 2) +
      [0, 5, 10, 15].map(function (v) { return T(gX(v), 572, v, 13, GREY, "middle"); }).join("") + '<rect data-k="gglow" x="187" y="541" height="14" rx="7" width="0" opacity=".22"/><rect data-k="gbar" x="190" y="544" height="8" rx="4" width="0"/><path data-k="gpk" d="M-4.500 535h9l-4.500 6z" fill="' + W + '"/>' +
      T(408, 555, "", 24, W, "end", "gt") + T(408, 572, "", 13.5, GREY, "end", "gpt");
    // Fuel stacks
    FUELS.forEach(function (q) {
      var k = q[0], x = q[1];
      h += '<path d="' + join(0, FN, function (i) { return pill(x, i); }) + '" fill="#000" fill-opacity=".45" stroke="' + ICE + '" stroke-opacity=".4"/>' + P(pill(x, 0) + pill(x, 1), RED, 1, ' stroke-opacity=".6"') +
        '<path data-k="' + k + 'g" fill="none" stroke-width="4" opacity=".2"/><path data-k="' + k + 'b"/><path data-k="' + k + 'p" d="M' + (x - 8) + ' 0l6 -4v8z" fill="' + W + '"/>' +
        '<text x="' + (x + 27) + '" y="440" text-anchor="middle" font-size="21" fill="' + W + '" data-k="' + k + 'c"><tspan data-k="' + k + 't"></tspan><tspan font-size="14" fill="' + ICE + '">%</tspan></text>' +
        '<path d="' + para(x - 4, 555, 62, 21, 8) + '" fill="' + ICE + '" fill-opacity=".16" stroke="' + ICE + '" stroke-opacity=".7"/>' + T(x + 27, 571, q[2], 16, W, "middle", "", ' letter-spacing=".8"');
    });
    // Altitude
    h += T(613, 192, "ALTITUDE", 18, ICE, "middle", "", ' letter-spacing="1"') + T(613, 224, "", 29, W, "middle", "altt") + P("M573 233H653", ICE, 1, ' stroke-opacity=".4"') + '<rect x="590" y="246" width="10" height="262" rx="5" fill="#000" fill-opacity=".8" stroke="' + ICE + '" stroke-opacity=".35"/>' +
      '<rect data-k="altg" x="586" width="18" rx="9" y="508" height="0" opacity=".22"/><rect data-k="alt" x="590" width="10" rx="5" y="508" height="0"/>' +
      [[10, "10"], [100, "100"], [1e3, "1K"], [1e4, "10K"], [1e5, "100K"], [1e6, "1M"]].map(function (q) { return P("M607 " + altY(q[0]) + "h9", ICE, 1.2) + T(620, altY(q[0]) + 4.5, U_.mark(q[1]), 14.5, GREY); }).join("") + P(join(1, 6, function (e) { return [2, 5].map(function (m) { return "M607 " + altY(m * Math.pow(10, e)) + "h4"; }).join(""); }), GREY, 1, ' stroke-opacity=".6"') +
      [[15000, YEL], [10000, AMB], [5000, RED]].map(function (q) { return P("M582 " + altY(q[0]) + "h6", q[1], 2.4); }).join("") +
      '<g data-k="altm"><path d="M573 -6L585 0L573 6Z" fill="' + W + '"/><rect x="590" y="0" width="10" height="7" rx="3.5" fill="#fff"/></g>' + T(573, 544, "V/S", 15, GREY) + T(653, 544, "", 18, W, "end", "vst") + T(573, 568, "AIR", 15, GREY) + T(653, 568, "", 18, W, "end", "airt");
    // Flight lamps and mode
    LAMPS.forEach(function (k, i) {
      var x = (i > 3 ? 159 : 151) + (i % 4) * (i > 3 ? 95 : 97), y = 601 + (i >> 2) * 31, d = lamp(x, y, 91, 26);
      h += '<g data-k="l_' + k + '" class="og-l"><path class="a" d="' + d + '"/><path class="b" d="' + d + '"/>' + T(x + 45.5, y + 19, LAMP_TEXT[i], 17.5, "", "middle", i ? "" : "cpl", ' font-weight="600" letter-spacing="1"').replace(' fill=""', "") + "</g>";
    });
    return h + '<g data-k="mode" class="og-m"><path d="M545 601H651V640L633 658H545Z" fill="' + ICE + '" fill-opacity=".14" stroke="' + ICE + '" stroke-opacity=".8" stroke-width="1.2"/><path d="M545 601H651V604H545Z" fill="' + W + '"/>' + T(598, 620, "MODE", 15, ICE, "middle", "", ' letter-spacing="2"') +
      T(594, 652, "", 35, W, "middle", "modet", ' font-weight="600" letter-spacing="1.5"') + "</g></svg>";
  }

  function html() { return '<div class="og-q" data-k="qfar"></div>' + shipLayer() + '<div class="og-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var B = CK.binder(el), K = B.K, set = B.set, text = B.text, attr = B.attr, show = B.show, raf = 0, gnd = { state: "none" };
    var g = { alt: CK.glide(), agl: CK.glide(), g: CK.glide(), boost: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.alt)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      var y = num(g.alt.val) ? altY(g.alt.val) : AY0, h = f1(AY0 - y), w = f1(gX(g.g.val || 0) - GX0);
      attr("alt", "y", y); attr("alt", "height", h); attr("altg", "y", f1(y - 4)); attr("altg", "height", h ? f1(h + 8) : 0); attr("altm", "transform", "translate(0 " + y + ")");
      attr("gbar", "width", w); attr("gglow", "width", w ? f1(w + 6) : 0);
      attr("bst", "width", f1(num(g.boost.val) && g.boost.val > 0 ? BX0 - 200 + (BX1 - BX0) * clamp(g.boost.val, 0, 100) / 100 : 0));
      if (gnd.state === "near" || gnd.state === "low" || gnd.state === "landed") {
        var gy = gnd.state === "landed" ? GY0 : groundY(num(g.agl.val) ? g.agl.val : 0);
        attr("lander", "transform", "translate(165 " + f1(gy - 32) + ")"); attr("gndk", "y", f1(gy - 1.5));
        attr("beam", "d", GY0 - gy < 3 ? "" : "M190 " + f1(gy - 2) + "H216L249 383H157Z");
      }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuel(k, x, name, p, r, trend) {
      var f = trend && num(p) && num(r) && r >= 0.5 ? trend(p, r) : "", low = num(p) && p < 20; // f: being refuelled
      text(k + "r", f ? name + " " + f.toUpperCase() : "");
      set("n:" + k, lit(p, FN), function (n) { var d = join(0, n, function (i) { return pill(x, i); }); K[k + "b"].setAttribute("d", d); K[k + "g"].setAttribute("d", d); });
      attr(k + "b", "fill", low ? "url(#og-hot)" : "url(#og-pil)"); attr(k + "g", "stroke", low ? RED : ICE);
      text(k + "t", pct(p)); attr(k + "c", "fill", low ? RED : W); show(k + "p", num(p)); if (num(p)) attr(k + "p", "transform", "translate(0 " + f1(549 - clamp(p, 0, 100) * 1.04) + ")");
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {};
      gnd = CK.ground(s);
      CK.aim(g.alt, hasAlt ? s.altitude * G.FT : null, now); CK.aim(g.agl, gnd.ft, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now);
      // Boost
      text("bstt", num(b.reserves) ? pct(b.reserves) + "%" : "--"); attr("bstt", "fill", b.critical ? RED : W); attr("bstt", "class", b.critical ? "og-blink" : ""); attr("bstn", "fill", b.engaged ? YEL : W);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull), note = d.note || (hull === null ? "No hull data" : "");
      ["ship0", "shipg", "ship1", "shipe", "shipl", "shipc"].forEach(function (k) { attr(k, "d", shape.d); });
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull));
      attr("ship1", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : "url(#og-shp)"); attr("shipg", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : "#7fabff");
      text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : W);
      show("orn", !note); note = note.toUpperCase().replace(/^(NO OUTLINE|OUTLINE FILE)\s/, "$1|").split("|"); text("note1", note[0]); text("note2", note[1] || "");
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(MID).forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null;
        show("sh_" + f, !d.hideShields && !(any && v === null));
        set("s:" + f, v || 0, function (n) {
          var l = G.level(n), c = l === "bad" ? RED : l === "warn" ? YEL : ICE, a = arc(104, f, n);
          K["on_" + f].setAttribute("d", a); K["gl_" + f].setAttribute("d", a); K["rim_" + f].setAttribute("d", arc(106.8, f, n)); K["on_" + f].setAttribute("stroke", c); K["gl_" + f].setAttribute("stroke", c);
        });
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5) + '" y="' + f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 6) + '" width="7" height="12" rx="3.5" fill="' + INK + '" stroke="' + (move ? YEL : W) + '" stroke-width="1.3"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "og-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Ground
      var st = gnd.state, close = st === "near" || st === "low", c = st === "low" ? LOW : YEL, land = st === "landed";
      attr("gndn", "fill", close ? YEL : ICE); attr("gndb", "d", para(149, 199, 100, close ? 41 : 33, close ? 11 : 9)); attr("gndb", "fill", close ? c : "#000"); attr("gndb", "fill-opacity", close ? 1 : 0.5); attr("gndb", "stroke", close ? "none" : ICE);
      text("gndt", land ? "LANDED" : gnd.ft === null ? "---" : feet(gnd.ft / G.FT)); attr("gndt", "font-size", close ? 40 : land ? 22 : 25); attr("gndt", "y", close ? 234 : land ? 223 : 223.5); attr("gndt", "fill", close ? INK : W); attr("gndt", "font-weight", close ? 600 : 500);
      text("gnds", close ? rate(num(s.vsi) ? s.vsi : null, " ") + " " + U_.FTS() : land && gnd.ft !== null ? feet(gnd.ft / G.FT) + " " + U_.FT() : land ? "" : U_.FT()); attr("gnds", "fill", close ? W : GREY); attr("gnds", "font-size", close ? 18 : 14.5); attr("gnds", "y", close ? 260 : 251);
      attr("gndg", "opacity", close || land ? 1 : 0.5); show("gndf", st === "far"); show("gndm", close || land); show("gndp", close);
      attr("ring", "stroke", c); attr("gndk", "fill", c); attr("beam", "fill", st === "low" ? "url(#og-bm2)" : "url(#og-bm1)");
      // Speed, G-load, fuel
      text("spdt", num(s.speed) ? commas(Math.abs(U_.spd(s.speed))) : "---");
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? RED : gz === "warn" ? YEL : "#c4f0e4"; attr("gbar", "fill", gc); attr("gglow", "fill", gc); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--");
      show("gpk", num(gm.peak)); if (num(gm.peak)) attr("gpk", "transform", "translate(" + gX(gm.peak) + " 0)"); text("gpt", num(gm.peak) ? "PEAK " + Math.abs(gm.peak).toFixed(1) : "");
      FUELS.forEach(function (q) { fuel(q[0], q[1], q[2], s[q[0]], r[q[0]], d.trend); });
      // Altitude: the bar takes the height-warning colours near the ground (zones in gauge.js)
      var z = ZONE[hasAlt ? G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude) : "hi"] || "ice", v = hasAlt ? rate(s.vsi) : "---";
      text("altt", feet(s.altitude)); attr("alt", "fill", "url(#og-a-" + z + ")"); attr("altg", "fill", { ice: ICE, yel: YEL, amb: AMB, red: RED }[z]); show("altm", hasAlt);
      text("vst", v); attr("vst", "font-size", v.length > 6 ? 15 : 18); attr("vst", "fill", hasAlt && num(s.vsi) && s.vsi < -0.15 ? YEL : W); text("airt", hasAlt && num(s.density) ? s.density.toFixed(2) : "---");
      // Lamps
      var fl = s.ifcs || {}, m = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[m.mode];
      LAMPS.forEach(function (k, i) { var q = d.ind(fl[k]), dc = !i && q === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + k, "class", "og-l " + (dc ? "warn" : q)); });
      text("modet", mm || "--"); attr("mode", "class", "og-m" + (!mm ? " none" : m.spooled ? "" : " spool"));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, altY: altY, groundY: groundY, gX: gX, lit: lit, arc: arc, hullTop: hullTop };
});
