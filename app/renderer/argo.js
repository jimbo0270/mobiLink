/* Argo Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "argo" in config.json. The moulded casing,
   frame, slate glass and empty fuel bars are one picture (img/argo-panel.png, made by tools/make-argo-panel.js); the readings
   on top are built once and then updated (see cockpit.js).
   - Argo builds plain, tough work vehicles: no dials, one row of small lamps, yellow readings.
   - The landing display comes up below 5,000 ft above ground, on height alone, as on MISC (user): these ships are big too.
   - Boost shows only while in use or refilling; altitude, height above ground and climb rate only near a planet.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDArgo = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#f3f1e4", YE = "#f5e45a", SA = "#ff9d78", OR = "#ff8f2e", R = "#ff4a3a", SG = "#a9b0ab", DM = "#747c7a", TR = "#474f50", INK = "#1a1d1b", GRN = "#7fe3b0";
  var ZONE = { hi: CR, z1: YE, z2: OR, z3: R };
  function f1(v) { return Math.round(v * 10) / 10; }
  function commas(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ","); }

  // ---- Readings to text ----
  function feet(m) { // from metres: "39,416", "328K" from 100,000 ft, "---" without a sensible reading
    if (!num(m) || Math.abs(m * U_.k()) >= 1e7) return "---";
    var v = Math.round(m * U_.k());
    return Math.abs(v) < 100000 ? commas(v) : Math.round(v / 1000) + "K";
  }
  function pct(p) { return num(p) ? Math.round(clamp(p, 0, 100)) + "%" : "--"; }
  function rate(ms, gap) { if (!num(ms)) return "---"; var v = Math.round(Math.abs(ms * U_.k())); return (v < 1 ? "" : (ms < 0 ? "\u25BC" : "\u25B2") + (gap || "")) + commas(v); }
  function heading(h) { if (!num(h)) return ["---", ""]; h = (Math.round(h) % 360 + 360) % 360; return [String(h), ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]]; }
  function gearText(g) { return g === "deployed" ? ["GEAR DOWN", GRN] : g === "retracted" ? ["GEAR UP", OR] : g === "deploying" || g === "retracting" ? ["GEAR MOVING", OR] : ["", GRN]; }
  function nameFit(name) { // the stamped name plate: wide letters for short names, narrow ones for long names [size px, width %]
    var n = Math.max(1, String(name || "").length);
    return n <= 13 ? [f1(Math.min(21, 208 / (0.86 * n))), 125] : [f1(Math.min(19, 208 / (0.56 * n))), 75];
  }

  // ---- Landing: on height alone, whatever the gear does; the last 500 ft take half of the scale ----
  var ENTER = 5000, LEAVE = 5400;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { ft = clamp(ft, 0, ENTER); return f1(ft <= 500 ? 415 - ft * 0.265 : 282.5 - (ft - 500) * 132.5 / 4500); }

  // ---- Fuel bars: 20 cells, one per 5 % ----
  function cells(p) { return num(p) && p > 0 ? Math.max(1, Math.min(20, Math.ceil(p / 5 - 0.001))) : 0; }
  function ladder(x, n) { for (var i = 0, d = ""; i < n; i++) d += "M" + x + " " + f1(425 - i * 12.7) + "h18v8.5h-18z"; return d; }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY = 276, RAD = 112, SHIP = 0.46, SMALL = 0.391, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function U(x, y, z, k, unit, uz, a) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + CR + '"' + B + (a ? ' text-anchor="' + a + '"' : "") + ' data-k="' + k + 'c"><tspan data-k="' + k + '"></tspan><tspan dx="4" font-size="' + uz + '" fill="' + SG + '"' + (unit ? "" : ' data-k="' + k + 'u"') + ">" + unit + "</tspan></text>"; }
  function cut(x, y, w, h, c) { return "M" + x + " " + y + "H" + (x + w) + "V" + (y + h) + "H" + (x + c) + "L" + x + " " + (y + h - c) + "Z"; } // one cut corner, like Argo's own lamps
  var B = ' font-weight="600"', BB = ' font-weight="700"';

  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 564], ["qfuel", "QTM", 616]];

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="ar" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="ar-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f3e2"/><stop offset="1" stop-color="#b9b8a4"/></linearGradient><clipPath id="ar-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs><g data-k="craft">';
    h += '<path data-k="ring" d="' + [45, 135, 225, 315].map(function (a) { return "M" + pt(CX, CY, RAD - 5, a) + "L" + pt(CX, CY, RAD + 7, a); }).join("") + '" stroke="' + SA + '" stroke-width="2"/>';
    h += Object.keys(FACES).map(function (f) {
      var d = arc(CX, CY, RAD, FACES[f] - 38, FACES[f] + 38);
      return '<g data-k="sh_' + f + '" fill="none"><path d="' + d + '" stroke="' + TR + '"/><path data-k="on_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="#3a4142" stroke="' + SG + '" stroke-width="2.500"/><g clip-path="url(#ar-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g></svg>';
  }

  function landLayer() {
    var h = '<g data-k="land"><path data-k="lchip" d="' + cut(270, 131, 116, 24, 8) + '"/>' + T(328, 149.5, "", 18, INK, "middle", "lname", BB + ' letter-spacing="1"') + T(267, 224, "", 66, YE, "", "ln", B) + T(270, 254, U_.TOGO(), 16, CR) + T(270, 288, "", 23, CR, "", "sink", B) + T(270, 314, "", 17, GRN, "", "gears", B);
    [[5000, 1], [2500, 1], [500, 1], [400, 0], [300, 0], [250, 1], [200, 0], [100, 0], [0, 1]].forEach(function (q) { var y = groundY(q[0]); h += '<path d="M' + (q[1] ? 468 : 474) + " " + y + 'H482" stroke="' + (q[1] ? CR : DM) + '" stroke-width="1.500"/>' + (q[1] ? T(463, f1(y + 5), commas(U_.mark(q[0])), 14, SG, "end") : ""); });
    h += '<rect x="486" y="150" width="12" height="265" fill="' + TR + '"/><rect data-k="lbar" x="486" y="415" width="12" height="0"/>' +
      '<g data-k="mark" transform="translate(481 387)"><path data-k="markf" d="M1 28H49V14L41 6H1Z" stroke="' + INK + '" stroke-width="2"/><path d="M18 11L25 21L32 11Z" fill="' + INK + '"/></g>';
    return h + '<pattern id="ar-hz" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)"><rect width="20" height="20" fill="#1b1d1a"/><rect width="10" height="20" fill="' + YE + '"/></pattern><rect x="268" y="426" width="282" height="20" fill="url(#ar-hz)"/><rect x="365" y="425" width="88" height="22" fill="#262c2e"/>' + T(409, 442, "GROUND", 17, CR, "middle", "", BB + ' letter-spacing="1.500"') + "</g>";
  }

  function liveLayer() {
    var h = '<svg class="ar" viewBox="25 5 750 745" role="img" aria-label="Ship status">';
    // Left: speed, G-load, boost
    h += T(160, 148, "SPEED", 15, SG) + T(159, 192, "", 52, CR, "", "spd", B) + T(161, 208, U_.MPH(), 14, SG);
    h += T(160, 244, "G-LOAD", 15, SG) + '<text x="159" y="272" font-size="28" data-k="gc"><tspan data-k="gt"></tspan><tspan dx="4" font-size="14" fill="' + SG + '">G</tspan></text><text data-k="pk" x="161" y="293" font-size="14" fill="' + SG + '">PEAK <tspan data-k="pkt" fill="' + CR + '"></tspan></text>';
    h += '<g data-k="bsg">' + T(160, 331, "BOOST", 15, SG) + T(159, 360, "", 28, CR, "", "bstt") + '<rect x="160" y="370" width="90" height="7" fill="' + TR + '"/><rect data-k="bst" x="160" y="370" width="0" height="7"/></g>';
    // Right: fuel
    FUELS.forEach(function (q) { h += T(q[2] + 9, 148, q[1], 15, SG, "middle") + T(q[2] + 9, 169, "", 19, CR, "middle", q[0] + "t", B) + '<path data-k="' + q[0] + 'l"/>'; });
    // Hull, and why something is missing
    h += T(395, 426, "HULL", 16, SG, "end", "hulln") + T(403, 428, "", 26, CR, "", "hullt", B) + T(400, 448, "", 13, SG, "middle", "note") + landLayer();
    // Flight strip: only what is being sent
    h += '<g data-k="hdg">' + T(160, 482, "HEADING", 14, SG) + U(159, 508, 25, "hdt", "", 16) + '</g><g data-k="altg">' + T(262, 482, "ALTITUDE", 14, SG) + U(261, 508, 25, "altt", U_.FT(), 14) + "</g>" +
      '<g data-k="far">' + T(388, 482, "ABOVE GROUND", 14, SG) + U(387, 508, 25, "aglt", U_.FT(), 14) + '</g><g data-k="vsg">' + T(640, 482, "CLIMB", 14, SG, "end") + U(640, 508, 25, "vst", U_.FTS(), 14, "end") + "</g>";
    // Flight indicators
    LAMPS.forEach(function (q, i) { var x = 160 + i * 60.6; h += '<g data-k="l_' + q[0] + '" class="ar-l"><path d="' + cut(f1(x), 530, 55.5, 22, 6) + '"/><text x="' + f1(x + 28.5) + '" y="546" font-size="14" text-anchor="middle"' + B + (i ? "" : ' data-k="cpl"') + ">" + q[1] + "</text></g>"; });
    // Master mode at the end of the title bar; fill rates above it while being refuelled
    return h + T(619, 599, "", 17, SA, "middle", "mode", B) + T(400, 567, "", 13, "#8dffb4", "middle", "fill", B) + "</svg>";
  }

  function html() { return '<div class="ar-q" data-k="qfar"></div>' + shipLayer() + '<div class="ar-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(0.9 * clamp(g.boost.val || 0, 0, 100)));
      FUELS.forEach(function (q) { attr(q[0] + "l", "d", ladder(q[2], cells(g[q[0]].val))); });
      if (close) { var y = groundY(gnd.state === "landed" ? 0 : g.agl.val || 0); attr("mark", "transform", "translate(481 " + f1(y - 28) + ")"); attr("lbar", "y", y); attr("lbar", "height", f1(415 - y)); }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, v = num(s.speed) ? Math.abs(U_.spd(s.speed)) : null;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now);
      set("name", s.name || "", function (n) { var q = nameFit(n), st = document.documentElement.style; st.setProperty("--ar-name", q[0] + "px"); st.setProperty("--ar-wide", q[1] + "%"); });
      // Layout: while landing, the ship moves aside, smaller
      show("land", close); show("gear", !close); show("ring", !close && !d.hideShields);
      attr("craft", "transform", close ? "translate(322 369) scale(" + SMALL + ") translate(-400 -276)" : ""); attr("craft", "stroke-width", close ? 12.8 : 8);
      attr("hulln", "x", close ? 382 : 395); attr("hulln", "y", close ? 360 : 426); attr("hulln", "text-anchor", close ? "start" : "end"); attr("hullt", "x", close ? 381 : 403); attr("hullt", "y", close ? 388 : 428);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#ar-shp)");
      text("hullt", pct(hull)); attr("hullt", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR); text("note", close ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("on_" + f, !!p); attr("on_" + f, "stroke-dasharray", q[0]); attr("on_" + f, "stroke-dashoffset", q[1]); attr("on_" + f, "stroke", l === "bad" ? R : l === "warn" ? OR : YE);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 4) + '" y="' + f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 6) + '" width="8" height="12" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + CR + '" stroke-width="1"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "ar-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing: yellow, orange below 500 ft, red below 50 ft
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : gnd.state === "near" ? OR : YE, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        ["lchip", "ln", "lbar", "markf"].forEach(function (k) { attr(k, "fill", c); });
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js, except while landing), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      show("altg", hasAlt); if (hasAlt) { text("altt", feet(s.altitude)); attr("alttc", "fill", (!close && ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)]) || CR); }
      show("far", !close && gnd.state !== "none" && gnd.state !== "landed"); if (!close && num(gnd.ft)) text("aglt", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); text("vst", rate(s.vsi));
      // Speed, boost, G-load
      text("spd", v === null ? "---" : String(Math.round(v)));
      show("bsg", G.boostShown(s.boost)); text("bstt", pct(b.reserves)); attr("bstt", "fill", b.critical ? R : CR); attr("bstt", "class", b.critical ? "ar-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : YE);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gc", "fill", gz === "bad" ? R : gz === "warn" ? OR : CR);
      show("pk", num(gm.peak)); if (num(gm.peak)) text("pkt", Math.abs(gm.peak).toFixed(1));
      // Fuel; while being refuelled, how fast and how long
      text("fill", FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); attr(q[0] + "t", "fill", low ? R : CR); attr(q[0] + "l", "fill", low ? R : YE);
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean).join("   "));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + q[0], "class", "ar-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", mm && !ms.spooled ? "ar-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, nameFit: nameFit, landing: landing, groundY: groundY, cells: cells, ladder: ladder, dash: dash, hullTop: hullTop };
});
