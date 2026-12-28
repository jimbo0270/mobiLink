/* Aopoa Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "aopoa" in config.json.
   The teal well, line of light, crystal triangles, empty fuel blocks, metal slats and title bar are one picture
   (img/aopoa-panel.png, made by tools/make-aopoa-panel.js); the readings on top are built once and then updated (see cockpit.js).
   - From the San'tok.yai's cockpit: slanted keys, lime readings, bracketed bars of slanted strokes. English labels only.
   - Fuel and boost lean with the edge of the well; G-load runs right across the foot (user).
   - Landing, from 500 ft above ground on height alone: you look down the well, and a bright frame sinks to its floor, the ground.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDAopoa = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#eafffd", TL = "#35e3e0", BU = "#7cc4fa", LM = "#c3f52a", SG = "#86bccb", YE = "#ffe45c", OR = "#ffb22e", R = "#ff4f43", GRN = "#7dffa0", INK = "#06191d";
  var ZONE = { hi: CR, z1: YE, z2: OR, z3: R };
  function f1(v) { return Math.round(v * 10) / 10; }
  function commas(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ","); }

  // ---- Readings to text ----
  function feet(m) { // from metres: "39,416", "328K" from 100,000 ft, "---" without a sensible reading
    if (!num(m) || Math.abs(m * U_.k()) >= 1e7) return "---";
    var v = Math.round(m * U_.k());
    return Math.abs(v) < 100000 ? commas(v) : Math.round(v / 1000) + "K";
  }
  function pct(p) { return num(p) ? String(Math.round(clamp(p, 0, 100))) : "--"; }
  function rate(ms, gap) { if (!num(ms)) return "---"; var v = Math.round(Math.abs(ms * U_.k())); return (v < 1 ? "" : (ms < 0 ? "\u25BC" : "\u25B2") + (gap || "")) + commas(v); }
  function heading(h) { if (!num(h)) return ["---", ""]; h = (Math.round(h) % 360 + 360) % 360; return [String(h), ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]]; }
  function gearText(g) { return g === "deployed" ? ["GEAR DOWN", GRN] : g === "retracted" ? ["GEAR UP", OR] : g === "deploying" || g === "retracting" ? ["GEAR MOVING", OR] : ["", GRN]; }
  function speed(v) { if (!num(v)) return "---"; v = Math.round(Math.abs(v)); return v < 10000 ? String(v) : v < 1e6 ? Math.round(v / 1000) + "K" : Math.round(v / 1e6) + "M"; }
  function nameSize(name) { return f1(clamp((395 / Math.max(1, String(name || "").length) - 1.5) / 0.7, 9, 25)); }

  // ---- The well: a rounded frame, narrow at the top. t 0 is its rim (500 ft), 1 its floor (the ground) ----
  function trap(t) {
    function l(a, b) { return a + (b - a) * t; }
    var p = [[l(294, 344), l(122, 250)], [l(506, 456), l(122, 250)], [l(554, 478), l(494, 374)], [l(246, 322), l(494, 374)]], r = l(24, 9);
    return p.map(function (q, i) {
      function to(m) { var d = Math.hypot(m[0] - q[0], m[1] - q[1]); return f1(q[0] + (m[0] - q[0]) * r / d) + " " + f1(q[1] + (m[1] - q[1]) * r / d); }
      return (i ? "L" : "M") + to(p[(i + 3) % 4]) + "Q" + f1(q[0]) + " " + f1(q[1]) + " " + to(p[(i + 1) % 4]);
    }).join("") + "Z";
  }
  var ENTER = CK.NEAR, LEAVE = 540;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function depth(ft) { return 1 - clamp(ft, 0, ENTER) / ENTER; }

  // ---- Fuel: ten leaning blocks, 22 high and 27.5 apart, filled from the bottom; the height of the fill's top edge ----
  var BB = 454, SL = 46 / 368; // foot of the blocks; lean of the well's edge
  function lean(y) { return (y - BB) * SL; }
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(BB - i * 27.5 - (p - i) * 22); }
  function boostY(p) { return f1(453 - 2.68 * clamp(num(p) ? p : 0, 0, 100)); }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 306, RAD = 112, SHIP = 0.45, SMALL = 0.286, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + '><tspan data-k="' + k + '"></tspan><tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan></text>";
  }
  var I = ' class="ao-i"';
  function side(k, y, name, unit, z, uz, w) { return '<g data-k="' + k + 'g">' + T(126, y, name, 13, BU, "", "", I) + N(125, y + 22, k, z, CR, "", unit, uz) + '<path d="M126 ' + (y + 30) + "H" + w + '" stroke="' + BU + '" stroke-opacity=".3"/></g>'; }
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 584], ["qfuel", "QTM", 625]];
  function slat(i) { // outline of flight indicator i: the first four lean one way, the rest the other
    var rt = i > 3, x = rt ? 407 + (i - 4) * 68 : 121 + i * 68, a = rt ? x : x + 11, b = rt ? x + 11 : x;
    return "M" + a + " 591H" + (a + 58) + "L" + (a + 62) + " 595L" + (b + 62) + " 633H" + (b + 4) + "L" + b + " 629Z";
  }

  // What changes seldom: ship, shields, the well's lines while landing, flight indicators
  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="ao" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="ao-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#4fdcd9"/></linearGradient><filter id="ao-gl" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3.5"/></filter><clipPath id="ao-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += '<g data-k="decor" fill="none" stroke="' + TL + '" stroke-width="1.2"><path d="' + trap(0.03) + '" opacity=".5"/><path d="' + trap(0.06) + '" opacity=".32"/></g>';
    h += '<g data-k="rings">' + [100, 200, 300, 400].map(function (v) { return '<path d="' + trap(depth(v)) + '" fill="none" stroke="#2aa7a9" stroke-width="1.5" opacity=".75"/>'; }).join("") +
      [100, 200, 300, 400, 500].map(function (v) { return T(400, f1(488 - 120 * depth(v)), U_.mark(v), 12, "#a8eeea", "middle"); }).join("") +
      '<path data-k="floor" d="' + trap(1) + '" fill-opacity=".2" stroke-width="2.5"/>' + T(400, 308, "GROUND", 21, CR, "middle", "", ' class="ao-b" letter-spacing="1"') + T(400, 341, "", 15, GRN, "middle", "gears", ' class="ao-b"') + "</g>";
    h += '<g data-k="craft"><g data-k="arcs" fill="none" stroke-width="8.5">' + Object.keys(FACES).map(function (f) {
      var d = arc(CX, CY0, RAD, FACES[f] - 36, FACES[f] + 36);
      return '<g data-k="sh_' + f + '"><path d="' + d + '" stroke="#0e4a52"/><path data-k="ag_' + f + '" d="' + d + '" pathLength="100" stroke-width="15" opacity=".35" filter="url(#ao-gl)"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("") + '</g><path data-k="ship0"' + tr + ' fill="#0a3a40" stroke="' + CR + '" stroke-width="2.5"/><g clip-path="url(#ao-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g>';
    LAMPS.forEach(function (q, i) {
      var x = (i > 3 ? 407 + (i - 4) * 68 : 121 + i * 68) + 36.5, t = '" x="' + x + '" y="617" font-size="14" text-anchor="middle"';
      h += '<g data-k="l_' + q[0] + '" class="ao-l"><path d="' + slat(i) + '"/><text class="gl' + t + ' filter="url(#ao-gl)"' + (i ? "" : ' data-k="cpl2"') + ">" + q[1] + '</text><text class="tx' + t + (i ? "" : ' data-k="cpl"') + ">" + q[1] + "</text></g>";
    });
    return h + "</svg>";
  }

  function rungs() { var h = "", y, i; for (i = 0; i < 38; i++) { y = 451 - i * 7; h += "M" + f1(677 + lean(y)) + " " + y + "l15 -5"; } return h; }
  function strokes() { var h = "", i; for (i = 0; i < 76; i++) h += "M" + (134 + i * 7) + " 575l5 -13"; return h; }

  function liveLayer() {
    var a0 = f1(673 + lean(180)), a1 = f1(673 + lean(456));
    var h = '<svg class="ao" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><clipPath id="ao-g"><rect data-k="gb" x="134" y="555" width="0" height="26"/></clipPath><clipPath id="ao-b"><rect data-k="bst" x="560" y="453" width="200" height="300"/></clipPath>' +
      FUELS.map(function (q) { return '<clipPath id="ao-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="540" y="454" width="150" height="300"/></clipPath>'; }).join("") + "</defs>";
    // Left: speed, then the height readings while there are any
    h += T(126, 157, "SPEED", 14, BU, "", "", ' class="ao-i" letter-spacing=".5"') + T(125, 201, "", 50, LM, "", "spd") + T(127, 219, U_.MPH(), 13, SG) + side("alt", 268, "ALTITUDE", U_.FT(), 21, 12, 230) + side("agl", 330, "ABOVE GROUND", U_.FT(), 21, 12, 230) + side("vs", 392, "CLIMB", U_.FTS(), 18, 11, 222);
    h += '<g data-k="hdg">' + T(392, 157, "HDG", 13, BU, "end", "", I) + N(400, 158, "hdt", 20, CR, "", " ", 14) + "</g>";
    // Hull (moves aside with the ship), and why something is missing
    h += T(392, 464, "HULL", 14, BU, "end", "hulln", I) + N(401, 465, "hull", 23, CR, "", "%", 23) + T(400, 482, "", 11.5, SG, "middle", "note");
    // Landing: the number on the left, the sinking frame in the well
    h += '<g data-k="land"><path data-k="lchip" d="M133 244H236L227 270H124Z"/>' + T(180, 262.5, "", 16, INK, "middle", "lname", ' class="ao-i ao-b" letter-spacing=".5"') + T(124, 324, "", 58, LM, "", "ln", ' class="ao-s"') + T(126, 343, U_.TOGO(), 12.5, CR) + T(125, 367, "", 16, CR, "", "sink") +
      '<g data-k="mark" fill="none"><path data-k="fr0" stroke-width="13" opacity=".28"/><path data-k="fr1" stroke-width="5"/><path data-k="fr2" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/></g></g>';
    // Fuel and boost
    FUELS.forEach(function (q) {
      var x = q[2], d = "", i, y1, y0;
      for (i = 0; i < 10; i++) { y1 = BB - i * 27.5; y0 = y1 - 22; d += "M" + f1(x + lean(y0)) + " " + y0 + "h32L" + f1(x + 32 + lean(y1)) + " " + y1 + "h-32Z"; }
      h += N(f1(x + 16 + lean(172)), 167, q[0] + "t", 15.5, CR, "middle", "%", 15.5) + '<path data-k="' + q[0] + 'l" clip-path="url(#ao-' + q[0] + ')" d="' + d + '"/>' + T(x + 13, 472, q[1], 12.5, BU, "middle", "", I);
    });
    h += '<g data-k="bsg" fill="none">' + N(f1(688 + lean(172)), 167, "bstt", 15.5, CR, "middle", "%", 15.5) + T(691, 472, "BOOST", 12.5, BU, "middle", "", I) + '<path d="M' + a0 + " 184v-6h23v6M" + a1 + ' 451v6h23v-6" stroke="' + TL + '" stroke-width="1.8"/><path d="' + rungs() + '" stroke="#17606a" stroke-width="2.6"/><path data-k="bstr" clip-path="url(#ao-b)" d="' + rungs() + '" stroke-width="2.8"/></g>';
    // G-load across the foot; while being refuelled, how fast and how long between its label and value
    h += T(126, 549, "G-LOAD", 14, BU, "", "", I) + T(194, 549, "", 13, SG, "", "pk") + N(674, 550, "gt", 21, CR, "end", "G", 13) + T(445, 549, "", 12.5, GRN, "middle", "fill") + '<path data-k="gf" clip-path="url(#ao-g)" d="' + strokes() + '" fill="none" stroke-width="2.8"/><path data-k="gm" d="M0 558v21" stroke="#fff" stroke-width="2.5"/>';
    return h + T(575, 662, "", 14, LM, "middle", "mode", ' class="ao-s"') + "</svg>";
  }

  function html() { return '<div class="ao-q" data-k="qfar"></div>' + shipLayer() + '<div class="ao-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "y", boostY(g.boost.val)); attr("gb", "width", f1(532 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); });
      if (close) { var p = trap(depth(gnd.state === "landed" ? 0 : g.agl.val || 0)); attr("fr0", "d", p); attr("fr1", "d", p); attr("fr2", "d", p); }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--ao-name", nameSize(n) + "px"); });
      // Layout: while landing, the well is the way down, and the ship moves to the lower left, small
      show("land", close); show("rings", close); show("decor", !close); show("gear", !close);
      attr("craft", "transform", close ? "translate(153 425) scale(" + SMALL + ") translate(-400 -306)" : ""); attr("arcs", "stroke-width", close ? 13 : 8.5);
      attr("hulln", "x", close ? 191 : 392); attr("hulln", "y", close ? 418 : 464); attr("hulln", "font-size", close ? 11.5 : 14); attr("hulln", "text-anchor", close ? "start" : "end");
      attr("hullc", "x", close ? 190 : 401); attr("hullc", "y", close ? 436 : 465); attr("hullc", "font-size", close ? 16 : 23); attr("hullu", "font-size", close ? 16 : 23);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#ao-shp)");
      text("hull", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR); text("note", close ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0), c = l === "bad" ? R : l === "warn" ? OR : "#7ff3ef";
        show("sh_" + f, !d.hideShields && !(any && p === null));
        ["ar_", "ag_"].forEach(function (k) { show(k + f, !!p); attr(k + f, "stroke-dasharray", q[0]); attr(k + f, "stroke-dashoffset", q[1]); attr(k + f, "stroke", c); });
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 5.5) + '" width="7" height="11" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : LM) + '" stroke-width="1.2"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "ao-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing: lime, red below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : LM, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); attr("ln", "fill", c); attr("floor", "fill", c); attr("floor", "stroke", c); attr("mark", "stroke", c);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", !close && num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      show("altg", hasAlt && !close); if (hasAlt) { text("alt", feet(s.altitude)); attr("altc", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); text("vs", rate(s.vsi));
      // Speed, boost, G-load
      text("spd", speed(U_.spd(s.speed)));
      show("bsg", G.boostShown(s.boost)); text("bstt", pct(b.reserves)); attr("bsttc", "fill", b.critical ? R : CR); attr("bsttc", "class", b.critical ? "ao-blink" : ""); attr("bstr", "stroke", b.critical || b.reserves < 20 ? R : TL);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? R : gz === "warn" ? OR : ""; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gtc", "fill", gc || CR); attr("gf", "stroke", gc || LM);
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(134 + 532 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel; while being refuelled, how fast and how long
      text("fill", FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); attr(q[0] + "tc", "fill", low ? R : CR); attr(q[0] + "l", "fill", low ? R : LM);
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean).join("     "));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) { text("cpl", dc ? "DCPL" : "CPLD"); text("cpl2", dc ? "DCPL" : "CPLD"); } attr("l_" + q[0], "class", "ao-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", "ao-s" + (mm && !ms.spooled ? " ao-blink" : ""));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, depth: depth, trap: trap, fuelY: fuelY, boostY: boostY, dash: dash, hullTop: hullTop, slat: slat };
});
