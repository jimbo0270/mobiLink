/* Crusader Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "crusader" in config.json.
   The casing, square screen (user), title bar and console tray are one picture (img/crusader-panel.png, made by
   tools/make-crusader-panel.js); the readings are built once and then updated (see cockpit.js).
   - Landing, from 3,000 ft above ground (user) on height alone: the aircraft symbol stays put and the ground comes up to it.
     The last 500 ft take half of the scale. Mint, amber below 500 ft, red below 50 ft, green when landed.
   - Boost shows while it is in use or refilling; altitude, height above ground and climb rate only near a planet.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDCrusader = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#d6efff", ST = "#5aa9ff", SK = "#7dbcff", MI = "#8dffe6", SG = "#a89f90", YE = "#ffe45c", OR = "#ffc928", R = "#ff5638", GRN = "#86ffb0", TR = "#2a3140", INK = "#0c1420", EDGE = "#a9d6ff";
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
  function nameSize(name) { return f1(Math.min(19, 380 / Math.max(1, String(name || "").length) / 0.68)); }

  // ---- Landing: where the ground stands under the symbol, whose wheels are at y 178 ----
  var ENTER = 3000, LEAVE = 3240;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { ft = clamp(ft, 0, ENTER); return f1(ft <= CK.NEAR ? 178 + ft * 0.22 : 288 + (ft - CK.NEAR) * 0.044); }

  // ---- Fuel: ten cells, 21.4 apart; the height of the fill's top edge, and of the topmost lit cell ----
  function cell(i) { return f1(361 - i * 21.4); }
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(376 - i * 21.4 - (p - i) * 13); }
  function litY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; return p ? f1(cell(Math.ceil(p) - 1) - 1) : 402; }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 278, RAD = 114, SHIP = 0.44, SMALL = 0.3, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { return f1(CX + r * Math.sin(a * Math.PI / 180)) + " " + f1(CY0 - r * Math.cos(a * Math.PI / 180)); }
  function arc(r, a, b) { return "M" + pt(r, a) + "A" + r + " " + r + " 0 0 1 " + pt(r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, bold, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (bold ? ' font-weight="' + (bold === true ? 700 : bold) + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz, bold) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (bold ? ' font-weight="700"' : "") + '><tspan data-k="' + k + '"></tspan><tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan></text>";
  }
  function side(k, y, name, unit) { return '<g data-k="' + k + 'g"><path d="M138 ' + y + 'H238" stroke="' + ST + '" opacity=".4"/>' + T(138, y + 17, name, 11.5, SK, "", "", 600) + N(138, y + 41, k, 22, CR, "", unit, 12) + "</g>"; }
  var UP = ' font-style="normal"';
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAFE"], ["stability", "STAB"], ["gravComp", "GCMP"], ["esp", "ESP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 564], ["qfuel", "QTM", 620]];

  // What changes seldom: ship, shields, the landing scale, the indicators
  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="cu" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="cu-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcf4ff"/><stop offset="1" stop-color="#6fb2f5"/></linearGradient><linearGradient id="cu-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3b892"/><stop offset="1" stop-color="#a48967"/></linearGradient><clipPath id="cu-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += '<g data-k="craft"><g data-k="arcs" fill="none" stroke-width="10">' + Object.keys(FACES).map(function (f) {
      var d = arc(RAD, FACES[f] - 37, FACES[f] + 37);
      return '<g data-k="sh_' + f + '"><path d="' + d + '" stroke="' + TR + '"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("") + '</g><path data-k="ship0"' + tr + ' fill="' + TR + '" stroke="' + EDGE + '" stroke-width="2.5"/><g clip-path="url(#cu-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g>';
    // The console's push buttons: light ring, face, name
    LAMPS.forEach(function (q, i) { var x = f1(160 + i * 53.2); h += '<g data-k="l_' + q[0] + '" class="cu-l"><rect class="g" x="' + f1(x - 17.5) + '" y="613.5" width="35" height="35" rx="11"/><rect class="w" x="' + f1(x - 15) + '" y="616" width="30" height="30" rx="9"/><rect class="f" x="' + f1(x - 10) + '" y="621" width="20" height="20" rx="4"/>' + T(x, 671.5, q[1], 12, "currentColor", "middle", i ? "" : "cpl", true, UP) + "</g>"; });
    return h + "</svg>";
  }

  function liveLayer() {
    var h = '<svg class="cu" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><pattern id="cu-hz" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="#1a1612"/><rect width="11" height="22" fill="#bfae90"/></pattern><clipPath id="cu-win"><rect x="458" y="122" width="82" height="292" rx="6"/></clipPath>' + FUELS.map(function (q) { return '<clipPath id="cu-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="' + q[2] + '" y="402" width="50" height="300"/></clipPath><clipPath id="cu-' + q[0] + 'o"><rect data-k="' + q[0] + 'o" x="' + (q[2] - 1) + '" y="402" width="50" height="300"/></clipPath>'; }).join("") + "</defs>";
    // Left: speed, then the height readings while there are any
    h += T(138, 136, "SPEED", 13.5, SK, "", "", 600) + T(137, 190, "", 58, MI, "", "spd", true) + T(138, 210, U_.MPH(), 13, SG) + side("alt", 232, "ALTITUDE", U_.FT()) + side("agl", 288, "ABOVE GROUND", U_.FT()) + side("vs", 344, "CLIMB", U_.FTS());
    // Heading and hull; why something is missing, or fill rates while being refuelled, under the hull
    h += '<g data-k="hdg"><text x="400" y="138" font-size="20" font-weight="600" fill="' + CR + '" text-anchor="middle"><tspan fill="' + SK + '" font-size="13">HDG </tspan><tspan data-k="hdt"></tspan><tspan data-k="hdtu" dx="5" font-size="14" fill="' + SG + '"></tspan></text></g>' + T(400, 446, "HULL", 13, SK, "middle", "", 600) + N(400, 487, "hull", 40, CR, "middle", "%", 40, true) + T(400, 509, "", 12, SG, "middle", "note") + T(400, 503, "", 12, GRN, "middle", "fill0", 600) + T(400, 517, "", 12, GRN, "middle", "fill1", 600);
    // Landing: the window, its scale, the ground (moved up and down), and the aircraft symbol, which never moves
    h += '<g data-k="land"><g data-k="lc"><rect x="262" y="122" width="116" height="28" rx="4" fill="currentColor"/>' + T(320, 142.5, "", 18, INK, "middle", "lname", 800) + T(248, 222, "", 74, "currentColor", "", "ln", 800) + '<rect x="458" y="122" width="82" height="292" rx="6" fill="#12161c"/>';
    [100, 300, 500, 1000, 2000, 3000].forEach(function (v) { var y = groundY(v); h += '<path d="M452 ' + y + "H470M528 " + y + 'H540" stroke="' + SK + '" stroke-width="1.6"/>' + T(448, f1(y + 5), commas(U_.mark(v)), 14, CR, "end", "", "", UP); });
    h += '<path d="M499 184V414" stroke="' + SK + '" stroke-width="1.5" stroke-dasharray="3 5" opacity=".7"/><g clip-path="url(#cu-win)"><g data-k="gnd" transform="translate(0 398)"><rect x="458" y="0" width="82" height="300" fill="url(#cu-hz)"/><rect x="458" y="0" width="82" height="24" fill="#12161c"/><rect x="458" y="0" width="82" height="5" fill="currentColor"/>' + T(499, 20, "GROUND", 13.5, CR, "middle", "", 800, UP) + '</g></g><rect x="458" y="122" width="82" height="292" rx="6" fill="none" stroke="' + SK + '" stroke-width="1.5"/>';
    h += '<g fill="none" stroke="#fff"><path d="M464 158H488L493 166H505L510 158H534" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="499" cy="156" r="7" fill="#12161c" stroke-width="3.5"/><path d="M486 163V174M512 163V174" stroke-width="3"/><path d="M481 176H491M507 176H517" stroke-width="4"/></g></g>';
    h += T(261, 253, U_.TOGO(), 14.5, CR, "", "", 600) + T(261, 282, "", 20, CR, "", "sink", 600) + T(261, 307, "", 14.5, GRN, "", "gears", true) + "</g>";
    // Right: fuel
    h += T(564, 136, "FUEL", 13.5, SK, "", "", 600);
    FUELS.forEach(function (q) {
      var x = q[2], cells = "", fill = "", i;
      for (i = 0; i < 10; i++) { cells += "M" + (x + 3) + " " + cell(i) + "h40q3 0 3 3v11q0 3 -3 3h-40q-3 0 -3 -3v-11q0 -3 3 -3z"; fill += "M" + (x + 2) + " " + f1(cell(i) + 2) + "h42v13h-42z"; }
      h += '<g data-k="' + q[0] + 'g">' + N(x + 23, 160, q[0] + "t", 17, CR, "middle", "%", 17, true) + '<path d="' + cells + '" fill="#15120f" fill-opacity=".5" stroke="#6d665b"/><path clip-path="url(#cu-' + q[0] + 'o)" d="' + cells + '" fill="none" stroke="' + EDGE + '" stroke-width="1.1"/><path data-k="' + q[0] + 'l" clip-path="url(#cu-' + q[0] + ')" d="' + fill + '"/><rect x="' + x + '" y="386" width="46" height="21" rx="4" fill="#33506f" stroke="' + SK + '"/>' + T(x + 23, 401.5, q[1], 12.5, CR, "middle", "", true) + "</g>";
    });
    // G-load, and boost while it is in use or refilling
    h += T(138, 454, "G-LOAD", 12.5, SK, "", "", 600) + N(270, 455, "gt", 22, CR, "end", "G", 13, true) + '<rect x="138" y="464" width="132" height="8" rx="2" fill="' + TR + '"/><rect data-k="gb" x="138" y="464" width="0" height="8" rx="2"/><path d="M182 476H216" stroke="' + OR + '" stroke-width="2"/><path d="M217 476H270" stroke="' + R + '" stroke-width="2"/><path data-k="gm" d="M0 461v14" stroke="#fff" stroke-width="2.2"/>' + T(138, 493, "", 12, SG, "", "pk") +
      '<g data-k="bsg">' + T(536, 454, "BOOST", 12.5, SK, "", "", 600) + N(666, 455, "bstt", 22, CR, "end", "%", 22, true) + '<rect x="536" y="464" width="130" height="8" rx="2" fill="' + TR + '"/><rect data-k="bst" x="536" y="464" width="0" height="8" rx="2"/></g>';
    return h + T(626, 635, "MODE", 11, SK, "middle", "", true, UP) + '<g data-k="mm">' + T(626, 663, "", 25, MI, "middle", "mode", 800) + "</g></svg>";
  }

  function html() { return '<div class="cu-q" data-k="qfar"></div>' + shipLayer() + '<div class="cu-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(1.3 * clamp(g.boost.val || 0, 0, 100))); attr("gb", "width", f1(132 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); attr(q[0] + "o", "y", litY(g[q[0]].val)); });
      if (close) attr("gnd", "transform", "translate(0 " + groundY(gnd.state === "landed" ? 0 : g.agl.val || 0) + ")");
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on, q;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--cu-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves to the left, small
      show("land", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(176 344) scale(" + SMALL + ") translate(-400 -278)" : ""); attr("arcs", "stroke-width", close ? 17 : 10); attr("ship0", "stroke-width", close ? 5 : 2.5);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#cu-shp)");
      text("hull", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR);
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), da = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("ar_" + f, !!p);
        attr("ar_" + f, "stroke-dasharray", da[0]); attr("ar_" + f, "stroke-dashoffset", da[1]); attr("ar_" + f, "stroke", l === "bad" ? R : l === "warn" ? OR : ST);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 4) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 6.5) + '" width="8" height="13" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : ST) + '" stroke-width="1.3"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "cu-blink" : "");
      });
      set("qt", !!d.traveling, function (o) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = o ? d.qt(w) : ""; }); });
      // Landing: mint, amber below 500 ft, red below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : gnd.state === "near" ? OR : MI, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lc", "color", c); attr("ln", "font-size", !land && U_.h(gnd.ft) >= 999.5 ? 56 : 74);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js; plain while the landing display does the warning), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", !close && num(s.heading)); text("hdt", hd[0] + (hd[1] ? "\u00B0" : "")); text("hdtu", hd[1]);
      show("altg", hasAlt); if (hasAlt) { text("alt", feet(s.altitude)); attr("altc", "fill", !close && ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); q = rate(s.vsi); text("vs", q); attr("vsc", "font-size", q.length > 6 ? 18 : 22);
      // Speed, boost, G-load
      q = speed(U_.spd(s.speed)); text("spd", q); attr("spd", "font-size", q.length > 3 ? 42 : 58);
      show("bsg", G.boostShown(s.boost)); q = pct(b.reserves); text("bstt", q); attr("bsttc", "fill", b.critical ? R : CR); attr("bsttc", "class", b.critical ? "cu-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : ST);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? R : gz === "warn" ? OR : ""; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gtc", "fill", gc || CR); attr("gb", "fill", gc || ST);
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(138 + 132 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel; while being refuelled, how fast and how long, under the hull
      var fills = FUELS.map(function (w) {
        var p = s[w[0]], low = num(p) && p < 20, rt = r[w[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(w[0] + "t", pct(p)); attr(w[0] + "tc", "fill", low ? R : CR); attr(w[0] + "l", "fill", low ? R : ST);
        return f ? w[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean);
      show("qfuelg", num(s.qfuel)); // some ships have no quantum tank
      [0, 1].forEach(function (i) { text("fill" + i, fills[i] || ""); if (!i) attr("fill0", "y", fills.length > 1 ? 503 : 509); });
      text("note", fills.length ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (w, i) { var o = d.ind(fl[w[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + w[0], "class", "cu-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mm", "class", mm && !ms.spooled ? "cu-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, fuelY: fuelY, litY: litY, dash: dash, hullTop: hullTop };
});
