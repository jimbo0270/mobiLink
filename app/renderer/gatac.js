/* Gatac Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "gatac" in config.json. The dusk sky, the
   black neon-lit frames and the empty hologram shapes are one picture (img/gatac-panel.png, made by tools/make-gatac-panel.js);
   the readings on top are built once and then updated (see cockpit.js).
   - Gatac's cockpit is all see-through holograms: here they float in front of a painted dusk sky. Main readings are HTML, so
     they can have the pink and blue ghost edges (text-shadow).
   - Every label is in English, never the alien script (user).
   - The landing display comes up below 5,000 ft above ground, on height alone, as on MISC and Argo.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDGatac = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#f7f3ff", VI = "#bda9ff", LI = "#c9bbf5", CY = "#74f1ec", YE = "#ffe08a", OR = "#ffb24d", R = "#ff5b6b", GRN = "#86f5b4", TR = "#4a4290", INK = "#0f0d26";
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
  function speed(v) { if (!num(v)) return ["", "----"]; var t = String(Math.round(Math.abs(v))); return ["0000".slice(t.length), t]; } // [dimmed leading zeros, number]
  function nameSize(name) { return f1(Math.min(25, (300 / Math.max(1, String(name || "").length) - 1.5) / 0.6)); }

  // ---- Landing: on height alone, whatever the gear does; the last 500 ft take half of the way down ----
  var ENTER = 5000, LEAVE = 5400, RINGS = [152, 190, 228, 266, 304];
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { ft = clamp(ft, 0, ENTER); return f1(ft <= 500 ? 342 - ft * 0.19 : 247 - (ft - 500) * 95 / 4500); }

  // ---- Fuel: the lit part of a slanted light bar, from its foot; m = 1 mirrors it for the right-hand side ----
  function bar(m, p) {
    var q = clamp(num(p) ? p : 0, 0, 100) / 100, x = 150 + 96 * q, y = f1(352 - 220 * q), X = function (v) { return f1(m ? 800 - v : v); };
    return q ? { lit: "M" + X(150) + " 352L" + X(x) + " " + y, top: "M" + X(x - 22) + " " + y + "H" + X(x + 11) } : { lit: "", top: "" };
  }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 252, RAD = 102, SHIP = 0.4, SMALL = 0.3725, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function H(k, x, y, z, a, unit, uz, pre) { // a floating reading: <k>c is the whole, <k> the number, <k>u its unit
    var pos = a === "end" ? "right:" + f1(775 - x) + "px" : a === "middle" ? "left:" + (x - 135) + "px;width:220px;text-align:center" : "left:" + (x - 25) + "px";
    return '<span class="gt-r" data-k="' + k + 'c" style="top:' + f1(y - 5 - z * 0.86) + "px;" + pos + ";font-size:" + z + "px;line-height:" + z + 'px">' + (pre ? '<span data-k="' + k + 'z" class="gt-z"></span>' : "") + '<span data-k="' + k + '"></span>' +
      (uz ? '<span class="gt-u" data-k="' + k + 'u" style="font-size:' + uz + 'px">' + unit + "</span>" : "") + "</span>";
  }
  function hex(x, y, w, h, c) { return "M" + (x + c) + " " + y + "H" + (x + w - c) + "L" + (x + w) + " " + (y + h / 2) + "L" + (x + w - c) + " " + (y + h) + "H" + (x + c) + "L" + x + " " + (y + h / 2) + "Z"; }
  function ring(y, w) { var x = 482; return "M" + (x - w) + " " + y + "L" + (x - w / 2) + " " + f1(y - w * 0.2) + "H" + (x + w / 2) + "L" + (x + w) + " " + y + "L" + (x + w / 2) + " " + f1(y + w * 0.2) + "H" + (x - w / 2) + "Z"; }
  var B = ' font-weight="600"';
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 0], ["qfuel", "QTM", 1]];

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="gt" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="gt-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f7ff"/><stop offset=".55" stop-color="#a99bff"/><stop offset="1" stop-color="#e59be0"/></linearGradient><clipPath id="gt-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath>' +
      '<filter id="gt-b3" filterUnits="userSpaceOnUse" x="250" y="110" width="300" height="290"><feGaussianBlur stdDeviation="3.5"/></filter><filter id="gt-b9" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter></defs><g data-k="craft">';
    h += Object.keys(FACES).map(function (f) {
      var a = FACES[f], d = arc(CX, CY0, RAD, a - 39, a + 39);
      return '<g data-k="sh_' + f + '" fill="none"><path d="' + d + '" stroke="' + TR + '" stroke-opacity=".6"/><g data-k="on_' + f + '"><path data-k="ha_' + f + '" d="' + d + '" pathLength="100" stroke-width="14" opacity=".35" filter="url(#gt-b3)"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/><path data-k="in_' + f + '" d="' + arc(CX, CY0, RAD - 9, a - 39, a + 39) + '" pathLength="100" stroke-width="1.3" opacity=".75"/></g></g>';
    }).join("");
    return h + '<path data-k="shipg"' + tr + ' fill="#a78dff" opacity=".5" filter="url(#gt-b9)"/><path data-k="ship0"' + tr + ' fill="#2c2760" stroke="#d8caff" stroke-width="3"/><g clip-path="url(#gt-lit)"><path data-k="ship1"' + tr + ' opacity=".92"/></g><g data-k="gear"></g></g></svg>';
  }

  function liveLayer() {
    var h = '<svg class="gt" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><linearGradient id="gt-fu" gradientUnits="userSpaceOnUse" x1="0" y1="352" x2="0" y2="132"><stop offset="0" stop-color="#ff8cc4"/><stop offset=".3" stop-color="#a78dff"/><stop offset="1" stop-color="' + CY + '"/></linearGradient></defs>';
    FUELS.forEach(function (q) { h += '<path data-k="' + q[0] + 'g" stroke="' + CY + '" stroke-width="16" opacity=".25"/><path data-k="' + q[0] + 'l" stroke-width="13"/><path data-k="' + q[0] + 'm" stroke="#fff" stroke-width="2.4"/>' + T(q[2] ? 660 : 140, 142, q[1], 13, LI, q[2] ? "end" : "start"); });
    // Hull (moves aside with the ship), and why something is missing
    h += T(393, 392, "HULL", 13, LI, "end", "hulln") + '<text data-k="hullc" x="401" y="393"><tspan data-k="hullt"></tspan><tspan font-size="13.5" fill="' + LI + '">%</tspan></text>' + T(400, 405.5, "", 10.5, LI, "middle", "note");
    // Landing: light rings over a pad marked GROUND; a ring goes dark once the marker is below it
    h += '<g data-k="land"><path data-k="lchip" d="' + hex(266, 122, 122, 24, 11) + '"/>' + T(327.5, 139, "", 14, INK, "middle", "lname", B + ' letter-spacing="1"') + T(248, 227, U_.TOGO(), 13, CR) + T(248, 281, "", 13, GRN, "", "gears") +
      '<g data-k="lc" fill="none" stroke="currentColor"><path d="' + ring(350, 62) + '" fill="currentColor" fill-opacity=".22" stroke-width="2.5"/><path d="' + ring(350, 40) + '" stroke-width="1.2" opacity=".7"/>' +
      RINGS.map(function (y, i) { return '<path d="' + ring(y, 50) + '" stroke="' + TR + '" stroke-width="2.5"/><path data-k="r' + i + '" d="' + ring(y, 50) + '" stroke-width="2.5"/>'; }).join("") +
      '<path data-k="beam" stroke-width="5" opacity=".55"/><g data-k="mark" transform="translate(482 342)"><path d="M-17 -15H17L0 5Z" fill="currentColor" stroke="' + INK + '" stroke-width="2"/></g></g>' +
      T(482, 382, "GROUND", 14, CR, "middle", "", B + ' letter-spacing="3"') + T(422, 156, commas(U_.mark(5000)), 11, LI, "end") + T(422, 251, U_.mark(500), 11, LI, "end") + "</g>";
    // Speed, G-load, boost
    h += T(400, 430, "SPEED", 13, LI, "middle") + T(400, 489, U_.MPH(), 12, LI, "middle") + T(141, 430, "G-LOAD", 13, LI) + '<text data-k="pk" x="141" y="489" font-size="12.5" fill="' + LI + '">PEAK <tspan data-k="pkt" fill="' + CR + '"></tspan></text>' +
      '<g data-k="bsg">' + T(659, 430, "BOOST", 13, LI, "end") + '<path d="M566 483.5h90" stroke="' + TR + '" stroke-width="7"/><path data-k="bst" stroke-width="7"/></g>';
    // Flight readings: only what is being sent
    h += T(141, 522, "HEADING", 12, LI, "", "hdg") + T(253, 522, "ALTITUDE", 12, LI, "", "altg") + T(390, 522, "ABOVE GROUND", 12, LI, "", "far") + T(659, 522, "CLIMB", 12, LI, "end", "vsg");
    LAMPS.forEach(function (q, i) { var x = f1(136 + i * 66.5), d = hex(x, 565, 62.5, 23, 9); h += '<g data-k="l_' + q[0] + '" class="gt-l"><path class="gl" d="' + d + '"/><path class="bx" d="' + d + '"/><text x="' + f1(x + 31.25) + '" y="580.8" font-size="11" text-anchor="middle"' + (i ? "" : ' data-k="cpl"') + ">" + q[1] + "</text></g>"; });
    // Master mode beside the title; fill rates under it while being refuelled
    h += T(637, 627, "", 15, CY, "middle", "mode", B) + T(400, 672, "", 12, "#8dffb4", "middle", "fill") + "</svg>";
    // The floating numbers
    return h + H("fuelt", 139, 167.5, 25, "", "%", 14) + H("qfuelt", 661, 167.5, 25, "end", "%", 14) + H("spd", 400, 473, 46, "middle", "", 0, true) + H("gt", 140, 464, 29, "", "G", 14) + H("bstt", 660, 463, 29, "end", "%", 20) +
      H("hdt", 140, 547, 21, "", "", 13) + H("altt", 252, 547, 21, "", U_.FT(), 12) + H("aglt", 389, 547, 21, "", U_.FT(), 12) + H("vst", 660, 547, 21, "end", U_.FTS(), 12) + H("ln", 246, 205, 50) + H("sink", 248, 256, 17);
  }

  function html() { return '<div class="gt-q" data-k="qfar"></div>' + shipLayer() + '<div class="gt-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide() };
    function col(k, c) { set("c:" + k, c, function () { K[k].style.color = c; }); }

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "d", "M566 483.5h" + f1(0.9 * clamp(g.boost.val || 0, 0, 100)));
      FUELS.forEach(function (q) { var b = bar(q[2], g[q[0]].val); attr(q[0] + "g", "d", b.lit); attr(q[0] + "l", "d", b.lit); attr(q[0] + "m", "d", b.top); });
      if (close) { var y = groundY(gnd.state === "landed" ? 0 : g.agl.val || 0); attr("mark", "transform", "translate(482 " + y + ")"); attr("beam", "d", "M482 " + y + "V350"); RINGS.forEach(function (v, i) { show("r" + i, y <= v + 4); }); }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--gt-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves aside, smaller
      show("land", close); show("lnc", close); show("sinkc", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(300 340) scale(" + SMALL + ") translate(-400 -252)" : ""); attr("craft", "stroke-width", close ? 10.7 : 7);
      attr("hulln", "x", close ? 348 : 393); attr("hulln", "y", close ? 334 : 392); attr("hulln", "text-anchor", close ? "start" : "end"); attr("hullc", "x", close ? 347 : 401); attr("hullc", "y", close ? 357 : 393); attr("hullc", "font-size", close ? 21 : 24);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d); attr("shipg", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#gt-shp)");
      text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR); text("note", close ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0), c = l === "bad" ? R : l === "warn" ? OR : VI;
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("on_" + f, !!p); show("in_" + f, !close);
        ["ha_", "ar_", "in_"].forEach(function (k) { attr(k + f, "stroke-dasharray", q[0]); attr(k + f, "stroke-dashoffset", q[1]); attr(k + f, "stroke", k === "in_" && c === VI ? CY : c); });
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 5.5) + '" width="7" height="11" rx="2" fill="' + (move ? OR : INK) + '" stroke="#fff" stroke-width="1"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "gt-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing: blue, orange below 500 ft, red below 50 ft
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : gnd.state === "near" ? OR : CY, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); col("lnc", c); attr("lc", "color", c);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js, except while landing), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", num(s.heading)); show("hdtc", num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      show("altg", hasAlt); show("alttc", hasAlt); if (hasAlt) { text("altt", feet(s.altitude)); col("alttc", (!close && ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)]) || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("far", on); show("agltc", on); if (on) text("aglt", feet(gnd.ft / G.FT));
      on = !close && hasAlt && num(s.vsi); show("vsg", on); show("vstc", on); text("vst", rate(s.vsi));
      // Speed, boost, G-load
      var v = speed(U_.spd(s.speed)); text("spdz", v[0]); text("spd", v[1]);
      on = G.boostShown(s.boost); show("bsg", on); show("bsttc", on); text("bstt", pct(b.reserves)); col("bsttc", b.critical ? R : CR); set("bcl", !!b.critical, function (x) { K.bsttc.classList.toggle("gt-blink", x); }); attr("bst", "stroke", b.critical || b.reserves < 20 ? R : CY);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); col("gtc", gz === "bad" ? R : gz === "warn" ? OR : CR);
      show("pk", num(gm.peak)); if (num(gm.peak)) text("pkt", Math.abs(gm.peak).toFixed(1));
      // Fuel; while being refuelled, how fast and how long
      text("fill", FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); col(q[0] + "tc", low ? R : CR); attr(q[0] + "l", "stroke", low ? R : "url(#gt-fu)");
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean).join("     "));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + q[0], "class", "gt-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", mm && !ms.spooled ? "gt-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, bar: bar, dash: dash, hullTop: hullTop };
});
