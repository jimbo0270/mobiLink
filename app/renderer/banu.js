/* Banu Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "banu" in config.json.
   The dash, the olive glass panels with their copper edges, the title strip and most of the linked dots are one picture
   (img/banu-panel.png, made by tools/make-banu-panel.js); the readings are built once and then updated (see cockpit.js).
   - A big hexagon for the ship, left and right alike but with sides of uneven length; indicators in one slim row (user).
   - The linked dots are faint decoration only, never information (user).
   - The cockpit's orange-red is everywhere here, so warnings use a sharper, pinker red (R).
   - Landing, from 500 ft above ground on height alone: a hexagon comes down a straight track to a bar marked GROUND.
   - Boost shows while it is in use or refilling; altitude, height above ground and climb rate only near a planet.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDBanu = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#fff3df", LM = "#e2fb62", CP = "#f3ab82", RL = "#ff7450", SG = "#cbb08f", YE = "#ffe45c", OR = "#ffb02e", R = "#ff2440", GRN = "#86ff9a", TR = "#4d170d", INK = "#141006";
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
  function nameSize(name) { return f1(Math.min(22, 400 / Math.max(1, String(name || "").length) / 0.76)); }

  // ---- Landing: 0.79 px a foot, down the track to the ground bar ----
  var ENTER = CK.NEAR, LEAVE = 540, G0 = 544;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { return f1(G0 - clamp(ft, 0, ENTER) * 0.79); }

  // ---- Fuel: ten cells, 25.6 apart; the height of the fill's top edge ----
  function cell(i) { return f1(382 - i * 25.6); }
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(402 - i * 25.6 - (p - i) * 19); }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 340, RAD = 148, SHIP = 0.575, SMALL = 0.23, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { return f1(CX + r * Math.sin(a * Math.PI / 180)) + " " + f1(CY0 - r * Math.cos(a * Math.PI / 180)); }
  function arc(r, a, b) { return "M" + pt(r, a) + "A" + r + " " + r + " 0 0 1 " + pt(r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, bold, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (bold ? ' font-weight="700"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz, bold) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (bold ? ' font-weight="700"' : "") + '><tspan data-k="' + k + '"></tspan><tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan></text>";
  }
  function side(k, y, name, unit) { return '<g data-k="' + k + 'g">' + T(130, y, name + ' <tspan fill="' + SG + '">' + unit + "</tspan>", 11, RL) + T(129, y + 22, "", 19, CR, "", k) + "</g>"; }
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAFE"], ["stability", "STAB"], ["gravComp", "GCMP"], ["esp", "ESP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 615], ["qfuel", "QTM", 649]];
  // The dots in the corners of the hexagon, out of the way while landing (the others are in the picture)
  var DOTS = [[232, 430, 7], [262, 486, 4], [272, 536, 3], [304, 562, 7], [344, 576, 3], [296, 512, 3], [500, 122, 3], [516, 160, 6], [526, 206, 4], [572, 440, 4], [536, 496, 7], [514, 556, 4], [474, 574, 3]];
  var LINES = [[0, 1], [1, 5], [5, 3], [2, 3], [3, 4], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12]];
  var MARK = "M-17 -20H13L33 -3L18 20H-15L-33 2Z";

  // What changes seldom: ship, shields, the landing scale, the indicators
  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"', v;
    var h = '<svg class="bn" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="bn-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0da"/><stop offset="1" stop-color="#d0936a"/></linearGradient><clipPath id="bn-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += '<g data-k="dots" opacity=".3"><path d="' + LINES.map(function (l) { var a = DOTS[l[0]], b = DOTS[l[1]]; return "M" + a[0] + " " + a[1] + "L" + b[0] + " " + b[1]; }).join("") + '" stroke="' + CP + '" stroke-width="1.2"/>' + DOTS.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#c8492b"/>' + (p[2] > 5 ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] + 3.5) + '" fill="none" stroke="' + CP + '"/>' : ""); }).join("") + "</g>";
    h += '<g data-k="scale"><rect x="466" y="134" width="48" height="412" fill="' + TR + '" fill-opacity=".6"/><path d="M466 134V546M514 134V546" stroke="' + CP + '" stroke-width="1.6"/>';
    for (v = 50; v <= 500; v += 50) h += '<path d="' + (v % 100 ? "M481 " + groundY(v) + "h18" : "M458 " + groundY(v) + "h8M473 " + groundY(v) + "h34") + '" stroke="' + CP + '" stroke-width="' + (v % 100 ? 1.2 : 1.8) + '" stroke-opacity="' + (v % 100 ? 0.45 : 0.8) + '"/>' + (v % 100 ? "" : T(452, f1(groundY(v) + 5), U_.mark(v), 15, CR, "end"));
    h += T(468, 574, "GROUND", 18, CR, "middle", "", true, ' letter-spacing="1.5"') + "</g>";
    h += '<g data-k="craft"><g data-k="arcs" fill="none" stroke-width="11">' + Object.keys(FACES).map(function (f) {
      var d = arc(RAD, FACES[f] - 37, FACES[f] + 37);
      return '<g data-k="sh_' + f + '"><path d="' + d + '" stroke="' + TR + '"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("") + '</g><path data-k="ship0"' + tr + ' fill="' + TR + '" stroke="' + CR + '" stroke-width="2.5"/><g clip-path="url(#bn-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g>';
    LAMPS.forEach(function (q, i) { var x = 130 + i * 68; h += '<g data-k="l_' + q[0] + '" class="bn-l"><rect x="' + x + '" y="616" width="64" height="20" rx="2.5"/>' + T(x + 32, 630.5, q[1], 12, "currentColor", "middle", i ? "" : "cpl") + "</g>"; });
    return h + "</svg>";
  }

  function liveLayer() {
    var h = '<svg class="bn" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs>' + FUELS.map(function (q) { return '<clipPath id="bn-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="' + q[2] + '" y="402" width="26" height="300"/></clipPath>'; }).join("") + "</defs>";
    // Left: speed, then the height readings while there are any
    h += T(130, 127, "SPEED", 13.5, RL) + T(128, 180, "", 54, LM, "", "spd", true) + T(130, 200, U_.MPH(), 13, SG) + side("alt", 250, "ALTITUDE", U_.FT()) + side("agl", 304, "ABOVE GND", U_.FT()) + side("vs", 358, "CLIMB", U_.FTS());
    // Heading and hull (the hull reading moves aside with the ship), why something is missing, fill rates while being refuelled
    h += '<g data-k="hdg">' + T(392, 146, "HDG", 14, RL, "end") + N(400, 147, "hdt", 22, CR, "", " ", 14) + "</g>" + T(390, 543, "HULL", 16, RL, "end", "hulln") + N(400, 545, "hull", 32, CR, "", "%", 32, true) + T(400, 564, "", 12, SG, "middle", "note") + T(400, 570, "", 12, GRN, "middle", "fill0") + T(400, 585, "", 12, GRN, "middle", "fill1");
    // Landing
    h += '<g data-k="land"><rect data-k="lchip" x="300" y="136" width="114" height="30"/>' + T(357, 157, "", 18, INK, "middle", "lname", true) + T(272, 262, "", 76, LM, "", "ln", true) + T(271, 290, U_.TOGO(), 15, CR) + T(270, 318, "", 19, CR, "", "sink") + T(271, 346, "", 15, GRN, "", "gears", true) +
      '<g data-k="lc"><rect data-k="beam" x="467" y="546" width="46" height="0" fill="currentColor" opacity=".3"/><path d="M418 548H526" stroke="currentColor" stroke-width="6"/><g data-k="mark" transform="translate(490 0)"><path d="' + MARK + '" fill="' + INK + '"/><path d="' + MARK + '" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path data-k="down" d="M-9 -5L0 5L9 -5" fill="none" stroke="#fff" stroke-width="3.5"/></g></g></g>';
    // Fuel
    h += T(615, 120, "FUEL", 13, RL);
    FUELS.forEach(function (q) {
      var x = q[2], cells = "", fill = "", i;
      for (i = 0; i < 10; i++) { cells += "M" + x + " " + cell(i) + "h26v21h-26z"; fill += "M" + (x + 1) + " " + f1(cell(i) + 1) + "h24v19h-24z"; }
      h += '<g data-k="' + q[0] + 'g">' + N(x + 13, 140, q[0] + "t", 13.5, CR, "middle", "%", 13.5, true) + '<path d="' + cells + '" fill="#38110a" stroke="#a8452a"/><path data-k="' + q[0] + 'l" clip-path="url(#bn-' + q[0] + ')" d="' + fill + '"/><rect x="' + (x - 3) + '" y="407" width="32" height="19" fill="#c23a1c" stroke="' + RL + '"/>' + T(x + 13, 420.5, q[1], q[1].length > 4 ? 9 : 11, CR, "middle", "", true) + "</g>";
    });
    // G-load, and boost while it is in use or refilling
    h += T(130, 466, "G-LOAD", 13, RL) + N(129, 499, "gt", 28, CR, "", "G", 14, true) + '<rect x="130" y="508" width="80" height="8" fill="' + TR + '"/><rect data-k="gb" x="130" y="508" width="0" height="8"/><path d="M157 519.5H177" stroke="' + OR + '" stroke-width="2"/><path d="M178 519.5H210" stroke="' + R + '" stroke-width="2"/><path data-k="gm" d="M0 505v14" stroke="#fff" stroke-width="2.2"/>' + T(130, 538, "", 12, SG, "", "pk") +
      '<g data-k="bsg">' + T(604, 466, "BOOST", 13, RL) + N(603, 497, "bstt", 25, CR, "", "%", 25, true) + '<rect x="604" y="508" width="68" height="8" fill="' + TR + '"/><rect data-k="bst" x="604" y="508" width="0" height="8"/></g>';
    return h + '<g data-k="mm"><rect x="606" y="644" width="64" height="23" rx="3" fill="' + LM + '"/>' + T(638, 661, "", 15, INK, "middle", "mode", true) + "</g></svg>";
  }

  function html() { return '<div class="bn-q" data-k="qfar"></div>' + shipLayer() + '<div class="bn-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(0.68 * clamp(g.boost.val || 0, 0, 100))); attr("gb", "width", f1(80 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); });
      if (close) { var y = groundY(gnd.state === "landed" ? 0 : g.agl.val || 0); attr("mark", "transform", "translate(490 " + Math.min(y, 525) + ")"); attr("beam", "y", y); attr("beam", "height", f1(546 - y)); } // the marker comes to rest on the bar
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on, q;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--bn-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves to the lower left, small
      show("land", close); show("scale", close); show("gear", !close); show("dots", !close);
      attr("craft", "transform", close ? "translate(290 484) scale(" + SMALL + ") translate(-400 -340)" : ""); attr("arcs", "stroke-width", close ? 21 : 11);
      attr("hulln", "x", close ? 335 : 390); attr("hulln", "y", close ? 481 : 543); attr("hulln", "font-size", close ? 13 : 16); attr("hulln", "text-anchor", close ? "start" : "end");
      attr("hullc", "x", close ? 334 : 400); attr("hullc", "y", close ? 504 : 545); attr("hullc", "font-size", close ? 21 : 32); attr("hullu", "font-size", close ? 21 : 32);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#bn-shp)");
      text("hull", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR);
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), da = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("ar_" + f, !!p);
        attr("ar_" + f, "stroke-dasharray", da[0]); attr("ar_" + f, "stroke-dashoffset", da[1]); attr("ar_" + f, "stroke", l === "bad" ? R : l === "warn" ? OR : LM);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 4) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 6.5) + '" width="8" height="13" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : LM) + '" stroke-width="1.3"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "bn-blink" : "");
      });
      set("qt", !!d.traveling, function (o) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = o ? d.qt(w) : ""; }); });
      // Landing: lime, red below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : LM, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); attr("ln", "fill", c); attr("lc", "color", c); show("down", !land);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", !close && num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      show("altg", hasAlt); if (hasAlt) { text("alt", feet(s.altitude)); attr("alt", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); q = rate(s.vsi); text("vs", q); attr("vs", "font-size", q.length > 6 ? 16.5 : 19);
      // Speed, boost, G-load
      q = speed(U_.spd(s.speed)); text("spd", q); attr("spd", "font-size", q.length > 3 ? 40 : 54);
      show("bsg", G.boostShown(s.boost)); q = pct(b.reserves); text("bstt", q); attr("bsttc", "font-size", q.length > 2 ? 20 : 25); attr("bsttu", "font-size", q.length > 2 ? 20 : 25); attr("bsttc", "fill", b.critical ? R : CR); attr("bsttc", "class", b.critical ? "bn-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : LM);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? R : gz === "warn" ? OR : ""; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gtc", "fill", gc || CR); attr("gb", "fill", gc || LM);
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(130 + 80 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel; while being refuelled, how fast and how long, at the foot of the hexagon
      var fills = FUELS.map(function (w) {
        var p = s[w[0]], low = num(p) && p < 20, rt = r[w[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(w[0] + "t", pct(p)); attr(w[0] + "tc", "fill", low ? R : CR); attr(w[0] + "l", "fill", low ? R : LM);
        return f ? w[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean);
      show("qfuelg", num(s.qfuel)); // some ships have no quantum tank
      [0, 1].forEach(function (i) { text("fill" + i, fills[i] || ""); attr("fill" + i, "x", close ? 276 : 400); attr("fill" + i, "text-anchor", close ? "start" : "middle"); });
      text("note", close || fills.length ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (w, i) { var o = d.ind(fl[w[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + w[0], "class", "bn-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mm", "class", mm && !ms.spooled ? "bn-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, fuelY: fuelY, dash: dash, hullTop: hullTop };
});
