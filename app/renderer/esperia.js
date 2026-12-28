/* Esperia Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "esperia" in config.json.
   The dark glass, light shafts, steel beams and spine are one picture (img/esperia-panel.png, made by
   tools/make-esperia-panel.js); the readings are built once and then updated (see cockpit.js).
   - Vivid reds over dark grey to black, thin pink outlines, hardly any white (user). To tone the reds down, change BG and ST
     here, and #d90d16 (lit buttons) in esperia.css.
   - Red is the normal colour here, so warnings are yellow, and blink when serious.
   - Landing, from 500 ft above ground on height alone: a long blade stands on a line marked GROUND, its light sinks to the tip.
   - Boost shows while it is in use or refilling; altitude, height above ground and climb rate only near a planet.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDEsperia = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var BG = "#ff1a1c", ST = "#ff1118", CR = "#ff4f45", RD = "#f0372f", PK = "#ff9db4", SG = "#b86f6d", OR = "#ffd640", GRN = "#86ffb0", TR = "#3a0d10", INK = "#12070a";
  var ZONE = { hi: CR, z1: "#ff9a3c", z2: "#ffb62e", z3: OR };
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
  function nameSize(name) { return f1(Math.min(21, 400 / Math.max(1, String(name || "").length) / 0.76)); }

  // ---- Landing: 0.54 px a foot down the blade, which narrows to its tip ----
  var ENTER = CK.NEAR, LEAVE = 540, BX = 463;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { return f1(402 - clamp(ft, 0, ENTER) * 0.54); }
  function halfW(ft) { return f1(4 + clamp(ft, 0, ENTER) * 0.074); }

  // ---- Fuel: ten cells, 21.4 apart; the height of the fill's top edge, and of the topmost lit cell ----
  function cell(i) { return f1(362 - i * 21.4); }
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(377 - i * 21.4 - (p - i) * 13.5); }
  function litY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; return p ? f1(cell(Math.ceil(p) - 1) - 1) : 402; }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 253, RAD = 117, SHIP = 0.45, SMALL = 0.278, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { return f1(CX + r * Math.sin(a * Math.PI / 180)) + " " + f1(CY0 - r * Math.cos(a * Math.PI / 180)); }
  function arc(r, a, b) { return "M" + pt(r, a) + "A" + r + " " + r + " 0 0 1 " + pt(r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, bold, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + ' font-weight="' + (bold ? 600 : 500) + '"' + (z >= 40 ? ' stroke="' + PK + '" stroke-width=".7"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz, bold) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + ' font-weight="' + (bold ? 600 : 500) + '"' + (z >= 40 ? ' stroke="' + PK + '" stroke-width=".7"' : "") + '><tspan data-k="' + k + '"></tspan><tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan></text>";
  }
  function side(k, y, name, unit, o) { return '<g data-k="' + k + 'g"><rect x="122" y="' + y + '" width="130" height="52" fill="' + ST + '" fill-opacity="' + o + '"/><path d="M122 ' + y + "v52" + '" stroke="' + RD + '" stroke-width="2"/>' + T(132, y + 18, name, 12, RD, "", "", true) + N(132, y + 43, k, 22, CR, "", unit, 12) + "</g>"; }
  var HL = '<g transform="translate(0 23.9) skewY(-7)">', HR = '<g transform="translate(0 -74.3) skewY(7)">'; // the tilted holograms
  // Flight indicators: two short lists beside the spine, a lamp on each
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAFE"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 558], ["qfuel", "QTM", 618]];

  // What changes seldom: ship, shields, the landing scale, the indicators
  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"', ticks = "", v;
    var h = '<svg class="es" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="es-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + BG + '" stop-opacity=".92"/><stop offset="1" stop-color="#b80812" stop-opacity=".85"/></linearGradient><clipPath id="es-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath><filter id="es-gl" filterUnits="userSpaceOnUse" x="240" y="90" width="320" height="320"><feGaussianBlur stdDeviation="4"/></filter></defs>';
    for (v = 0; v < 360; v += 5) ticks += "M" + pt(v % 30 ? 131 : 128, v) + "L" + pt(135, v);
    h += '<g data-k="ring" fill="none"><circle cx="400" cy="253" r="137" stroke="#ff2a2a" stroke-width="5" opacity=".35" filter="url(#es-gl)"/><circle cx="400" cy="253" r="137" stroke="#e8324a" stroke-width="1.3"/><path d="' + ticks + '" stroke="#ff7a70" opacity=".7"/></g>';
    h += '<g data-k="scale"><path d="M' + f1(BX - 43.2) + " 115.8L" + BX + " 99.6L" + f1(BX + 43.2) + " 115.8L" + (BX + 4) + " 402H" + (BX - 4) + 'Z" fill="#33060a" fill-opacity=".85" stroke="' + PK + '"/>';
    for (v = 100; v <= 500; v += 100) h += '<path d="M' + f1(BX - halfW(v)) + " " + groundY(v) + "H" + f1(BX + halfW(v)) + '" stroke="#ff3a34" stroke-width="1.1" opacity=".7"/>' + T(511, f1(groundY(v) + 5), U_.mark(v), 14.5, CR);
    h += T(402, 411, "GROUND", 15, CR, "end", "", true, ' letter-spacing="1"') + "</g>";
    h += '<g data-k="craft"><g data-k="arcs" fill="none" stroke-width="9">' + Object.keys(FACES).map(function (f) {
      var d = arc(RAD, FACES[f] - 37, FACES[f] + 37); // the pink edge is a slightly longer and wider arc underneath
      return '<g data-k="sh_' + f + '"><path d="' + d + '" stroke="#4a0a10"/><g data-k="ar_' + f + '"><path data-k="ao_' + f + '" class="es-ao" d="' + arc(RAD, FACES[f] - 37.35, FACES[f] + 37.35) + '" pathLength="100.95" stroke="' + PK + '"/><path data-k="ai_' + f + '" d="' + d + '" pathLength="100"/></g></g>';
    }).join("") + '</g><path data-k="ship0"' + tr + ' fill="#2a0c0f" stroke="' + PK + '" stroke-width="1.7"/><g clip-path="url(#es-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g>';
    LAMPS.forEach(function (q, i) {
      var c = i > 3, x = c ? 484 : 222, y = 546 + (i % 4) * 20, l = c ? x + 4 : x + 83;
      h += '<g data-k="l_' + q[0] + '" class="es-l"><rect class="b" x="' + x + '" y="' + y + '" width="94" height="18"/>' + T(c ? x + 18 : x + 76, y + 13.5, q[1], 12.5, "currentColor", c ? "" : "end", i ? "" : "cpl", true) + '<rect class="g" x="' + (l - 2.5) + '" y="' + (y + 0.5) + '" width="12" height="17" rx="3"/><rect class="p" x="' + l + '" y="' + (y + 3) + '" width="7" height="12"/></g>';
    });
    return h + "</svg>";
  }

  function liveLayer() {
    var h = '<svg class="es" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs>' + FUELS.map(function (q) { return '<clipPath id="es-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="' + q[2] + '" y="402" width="50" height="300"/></clipPath><clipPath id="es-' + q[0] + 'o"><rect data-k="' + q[0] + 'o" x="' + (q[2] - 1) + '" y="402" width="50" height="300"/></clipPath>'; }).join("") + "</defs>";
    // Left hologram: speed, then the height readings while there are any
    h += HL + T(132, 133, "SPEED", 13.5, RD, "", "", true) + T(130, 184, "", 56, BG, "", "spd", true) + T(132, 203, U_.MPH(), 13, SG) + side("alt", 222, "ALTITUDE", U_.FT(), 0.26) + side("agl", 282, "ABOVE GROUND", U_.FT(), 0.12) + side("vs", 342, "CLIMB", U_.FTS(), 0.26) + "</g>";
    // Heading; hull and mode in the spine; why something is missing and fill rates while being refuelled, at the foot
    h += '<g data-k="hdg"><text x="400" y="413" font-size="19" font-weight="500" fill="' + CR + '" text-anchor="middle"><tspan fill="' + RD + '" font-size="13" font-weight="600">HDG </tspan><tspan data-k="hdt"></tspan><tspan data-k="hdtu" dx="5" font-size="14" fill="' + SG + '"></tspan></text></g>';
    h += T(400, 455, "HULL", 13, RD, "middle", "", true, ' letter-spacing="1"') + N(400, 499, "hull", 42, BG, "middle", "%", 42, true) + '<g data-k="mm">' + T(400, 559, "", 27, CR, "middle", "mode", true, ' letter-spacing="1"') + "</g>";
    h += T(430, 686, "", 12, SG, "middle", "note") + T(430, 679, "", 12, GRN, "middle", "fill0") + T(430, 693, "", 12, GRN, "middle", "fill1");
    // Landing
    h += '<g data-k="land"><g data-k="lc"><rect x="276" y="126" width="118" height="28" fill="' + INK + '" stroke="currentColor" stroke-width="2"/>' + T(335, 146.5, "", 18, "currentColor", "middle", "lname", true, ' letter-spacing="1"') + T(272, 229, "", 68, "currentColor", "", "ln", true) +
      '<path data-k="blade" d="" fill="currentColor" opacity=".55"/><path data-k="e0" d="" stroke="currentColor" stroke-width="10" opacity=".35"/><path data-k="e1" d="" stroke="' + PK + '" stroke-width="6.2"/><path data-k="e2" d="" stroke="currentColor" stroke-width="5"/><path data-k="head" d="M-9 -15h18l-9 11z" fill="currentColor" stroke="' + PK + '"/><path d="M411 405H515" stroke="currentColor" stroke-width="5"/></g>' +
      T(275, 256, U_.TOGO(), 14.5, CR, "", "", true) + T(275, 284, "", 19, CR, "", "sink") + T(275, 308, "", 14.5, GRN, "", "gears", true) + "</g>";
    // Right hologram: fuel
    h += HR + T(552, 133, "FUEL", 13.5, RD, "", "", true);
    FUELS.forEach(function (q) {
      var x = q[2], cells = "", fill = "", i;
      for (i = 0; i < 10; i++) { cells += "M" + (x + 2.5) + " " + cell(i) + "h43q2.5 0 2.5 2.5v11.5q0 2.5 -2.5 2.5h-43q-2.5 0 -2.5 -2.5v-11.5q0 -2.5 2.5 -2.5z"; fill += "M" + (x + 1.5) + " " + f1(cell(i) + 1.5) + "h45v13.5h-45z"; }
      h += '<g data-k="' + q[0] + 'g">' + N(x + 24, 160, q[0] + "t", 17, CR, "middle", "%", 17, true) + '<path d="' + cells + '" fill="#1a0a0d" fill-opacity=".6" stroke="#7a1f22" stroke-width=".7"/><path clip-path="url(#es-' + q[0] + 'o)" d="' + cells + '" fill="none" stroke="' + PK + '" stroke-width=".8"/><path data-k="' + q[0] + 'l" clip-path="url(#es-' + q[0] + ')" d="' + fill + '"/><rect x="' + x + '" y="386" width="48" height="21" rx="3" fill="#7a0a10" stroke="' + BG + '"/>' + T(x + 24, 401.5, q[1], 12.5, "#ffc0b6", "middle", "", true) + "</g>";
    });
    h += "</g>";
    // Lower holograms: G-load, and boost while it is in use or refilling
    h += HL + T(130, 488, "G-LOAD", 13, RD, "", "", true) + N(280, 489, "gt", 23, CR, "end", "G", 13, true) + '<rect x="130" y="498" width="150" height="8" fill="' + TR + '" stroke="' + PK + '" stroke-width=".6"/><rect data-k="gb" x="130" y="498" width="0" height="8"/><path d="M180 509.5H219" stroke="' + OR + '" stroke-width="2"/><path d="M220 509.5H280" stroke="' + BG + '" stroke-width="2"/><path data-k="gm" d="M0 495v14" stroke="#fff" stroke-width="2.2"/>' + T(130, 526, "", 12, SG, "", "pk") + "</g>";
    h += '<g data-k="bsg">' + HR + T(520, 488, "BOOST", 13, RD, "", "", true) + N(670, 489, "bstt", 23, CR, "end", "%", 23, true) + '<rect x="520" y="498" width="150" height="8" fill="' + TR + '" stroke="' + PK + '" stroke-width=".6"/><rect data-k="bst" x="520" y="498" width="0" height="8"/></g></g>';
    return h + "</svg>";
  }

  function html() { return '<div class="es-q" data-k="qfar"></div>' + shipLayer() + '<div class="es-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(1.5 * clamp(g.boost.val || 0, 0, 100))); attr("gb", "width", f1(150 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); attr(q[0] + "o", "y", litY(g[q[0]].val)); });
      if (close) {
        var ft = gnd.state === "landed" ? 0 : g.agl.val || 0, y = groundY(ft), w = halfW(ft), e = "M" + f1(BX - w - 9) + " " + y + "H" + f1(BX + w + 9);
        attr("blade", "d", "M" + f1(BX - w) + " " + y + "H" + f1(BX + w) + "L" + (BX + 4) + " 402H" + (BX - 4) + "Z"); attr("e0", "d", e); attr("e1", "d", e); attr("e2", "d", e); attr("head", "transform", "translate(" + BX + " " + y + ")");
      }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on, q;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--es-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves to the left hologram, small
      show("land", close); show("scale", close); show("gear", !close); show("ring", !close);
      attr("craft", "transform", close ? "translate(0 23.9) skewY(-7) translate(200 352) scale(" + SMALL + ") translate(-400 -253)" : ""); attr("arcs", "stroke-width", close ? 18 : 9); attr("arcs", "class", close ? "small" : ""); attr("ship0", "stroke-width", close ? 5 : 1.7);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "ok" ? "url(#es-shp)" : OR);
      text("hull", pct(hull)); attr("hullc", "fill", lv === "ok" ? BG : OR); attr("hullc", "class", lv === "bad" ? "es-blink" : "");
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), da = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("ar_" + f, !!p);
        attr("ai_" + f, "stroke-dasharray", da[0]); attr("ai_" + f, "stroke-dashoffset", da[1]); attr("ao_" + f, "stroke-dasharray", f1((p || 0) + 0.95) + " 200"); attr("ao_" + f, "stroke-dashoffset", da[1]);
        attr("ai_" + f, "stroke", l === "ok" ? ST : OR); attr("ar_" + f, "class", l === "bad" ? "es-blink" : "");
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 4) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 6.5) + '" width="8" height="13" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : PK) + '" stroke-width="1.3"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "es-blink" : "");
      });
      set("qt", !!d.traveling, function (o) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = o ? d.qt(w) : ""; }); });
      // Landing: red, yellow below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? OR : BG, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lc", "color", c); show("head", !land);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", !close && num(s.heading)); text("hdt", hd[0] + (hd[1] ? "\u00B0" : "")); text("hdtu", hd[1]);
      show("altg", hasAlt); if (hasAlt) { text("alt", feet(s.altitude)); attr("altc", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); q = rate(s.vsi); text("vs", q); attr("vsc", "font-size", q.length > 6 ? 18 : 22);
      // Speed, boost, G-load
      q = speed(U_.spd(s.speed)); text("spd", q); attr("spd", "font-size", q.length > 3 ? 42 : 56);
      show("bsg", G.boostShown(s.boost)); q = pct(b.reserves); text("bstt", q); attr("bsttc", "fill", b.critical ? OR : CR); attr("bsttc", "class", b.critical ? "es-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? OR : ST);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "ok" ? "" : OR; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gtc", "fill", gc || CR); attr("gb", "fill", gc || ST); attr("gtc", "class", gz === "bad" ? "es-blink" : "");
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(130 + 150 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel; while being refuelled, how fast and how long, beside the telemetry line
      var fills = FUELS.map(function (w) {
        var p = s[w[0]], low = num(p) && p < 20, rt = r[w[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(w[0] + "t", pct(p)); attr(w[0] + "tc", "fill", low ? OR : CR); attr(w[0] + "l", "fill", low ? OR : ST);
        return f ? w[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean);
      show("qfuelg", num(s.qfuel)); // some ships have no quantum tank
      [0, 1].forEach(function (i) { text("fill" + i, fills[i] || "");  if (!i) attr("fill0", "y", fills.length > 1 ? 679 : 686); });
      text("note", close || fills.length ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (w, i) { var o = d.ind(fl[w[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + w[0], "class", "es-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mm", "class", mm && !ms.spooled ? "es-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, fuelY: fuelY, litY: litY, halfW: halfW, dash: dash, hullTop: hullTop };
});
