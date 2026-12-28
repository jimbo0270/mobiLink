/* Kruger Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "kruger" in config.json. The dashboard,
   glass, chrome and dial faces are one picture (img/kruger-panel.png, made by tools/make-kruger-panel.js); the readings on top
   are built once and then updated (see cockpit.js).
   - Kruger builds 50s sci-fi fighters with a modern version of a 1950s American concept-car dashboard (user).
   - Boost shows in the speedometer while in use or refilling; altitude, height and climb rate only near a planet.
   - Below 500 ft the landing display comes up in the glass: a ladder of boomerangs that goes out from the top.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDKruger = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#fff3cf", MT = "#86f7cf", AM = "#ffbe3d", YE = "#fff08a", R = "#ff5a48", SG = "#b9c1a4", TR = "#20261f", INK = "#0b0d0a", GRN = "#8dffb4";
  var ZONE = { hi: CR, z1: YE, z2: AM, z3: R };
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
  function gearText(g) { return g === "deployed" ? ["GEAR DOWN", MT] : g === "retracted" ? ["GEAR UP", AM] : g === "deploying" || g === "retracting" ? ["GEAR MOVING", AM] : ["", MT]; }
  function nameSize(name) { return f1(Math.min(35, 780 / Math.max(1, String(name || "").length))); } // the script badge shrinks for long names

  // ---- Scales ----
  // End of the speedometer for a speed as shown: 300 or 1500 m/s, or 600 or 3600 mph.
  function scale(v, was) { var a = U_.metric() ? 300 : 600, b = U_.metric() ? 1500 : 3600; return v > a || (was === b && v > a * 0.93) ? b : a; }
  function landing(gnd, was) { return gnd.state === "near" || gnd.state === "low" || gnd.state === "landed" || (was && gnd.state === "far" && gnd.ft < 560); }
  function rung(ft, i) { return i ? clamp(ft / 62.5 - i, 0, 1) : 1; } // how brightly a boomerang is lit: eight for 500 ft, the lowest always

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY = 228, RAD = 88, SHIP = 0.36, SMALL = 0.523, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function sweep(p) { return f1(clamp(num(p) ? p : 0, 0, 100)) + " 300"; }
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup. Text takes its colour from "color", so that the lettering can be thickened with a stroke of the same colour. ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" color="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function U(x, y, z, k, unit, uz, a, uc) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" color="' + CR + '"' + (a ? ' text-anchor="' + a + '"' : "") + ' data-k="' + k + 'c"><tspan data-k="' + k + '"></tspan><tspan dx="4" font-size="' + uz + '" color="' + (uc || CR) + '"' + (unit ? "" : ' data-k="' + k + 'u"') + ">" + unit + "</tspan></text>"; }
  function A(k, d, w, c) { return '<path data-k="' + k + '" d="' + d + '" fill="none" stroke="' + (c || MT) + '" stroke-width="' + w + '" pathLength="100" stroke-dasharray="0 300"/>'; }
  function ls(v) { return ' letter-spacing="' + v + '"'; }

  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", arc(216, 498, 51, -172, -8), 478, 495], ["qfuel", "QTM", arc(216, 498, 51, 172, 8), 515, 532]];

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="kr" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="kr-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f1d6"/><stop offset="1" stop-color="#8fa58b"/></linearGradient><clipPath id="kr-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs><g data-k="craft">';
    h += '<circle data-k="ring" cx="' + CX + '" cy="' + CY + '" r="79" fill="none" stroke="' + MT + '" stroke-opacity=".28" stroke-width="1" stroke-dasharray="1.500 5"/>';
    h += Object.keys(FACES).map(function (f) {
      var d = arc(CX, CY, RAD, FACES[f] - 39, FACES[f] + 39);
      return '<g data-k="sh_' + f + '" fill="none"><path d="' + d + '" stroke="' + TR + '"/><path data-k="on_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="#262c25" stroke="' + SG + '" stroke-width="2.500"/><g clip-path="url(#kr-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g></svg>';
  }

  function liveLayer() {
    var i, h = '<svg class="kr" viewBox="25 5 750 745" role="img" aria-label="Ship status">';
    // Flight indicators, between the tail fins at both ends of the glass
    LAMPS.forEach(function (q, n) {
      var m = n > 3, y = 211 + (n % 4) * 21;
      h += '<g data-k="l_' + q[0] + '" class="kr-l">' + T(m ? 592 : 208, y, q[1], 10.5, "", m ? "start" : "end", n ? "" : "cpl").replace(' color=""', "") + '<rect x="' + (m ? 579 : 216) + '" y="' + (y - 10.5) + '" width="5" height="13"/></g>';
    });
    // Hull (moves aside with the ship), and why something is missing
    h += '<g data-k="hullg">' + T(395, 348, "HULL", 10.5, SG, "end") + '<text x="403" y="349" font-size="16" color="' + CR + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="10" dx="2">%</tspan></text></g>';
    // Everything the landing display replaces
    h += '<g data-k="cruise">' + T(400, 361.5, "", 7.5, SG, "middle", "note") +
      '<g data-k="far">' + T(218, 137, "ABOVE GROUND", 9.5, SG) + U(218, 158, 16, "aglt", U_.FT(), 10) + '</g><g data-k="altg">' + T(582, 137, "ALTITUDE", 9.5, SG, "end") + U(582, 158, 16, "altt", U_.FT(), 10, "end") + '<g data-k="vsg">' + U(572, 349, 13, "vst", U_.FTS(), 9, "end") + "</g></g>" +
      '<g data-k="hdg">' + T(221, 348, "HDG", 9.5, SG) + U(257, 349, 13, "hdt", "", 10, "", SG) + "</g></g>";
    // Landing
    h += '<g data-k="land"><rect data-k="lchip" x="246" y="124" width="124" height="23" rx="11.500"/>' + T(308, 140.5, "", 13, INK, "middle", "lname", ls(1.5)) + T(243, 202, "", 43, AM, "", "ln") + T(246, 230, U_.TOGO(), 9.5, CR) + T(246, 268, "", 16, CR, "", "sink") + T(246, 296, "", 11, MT, "", "gears") + '<g data-k="lc">';
    for (i = 0; i < 8; i++) { var d = '<path d="M2 3C16 4 26 8 33 17C40 8 50 4 64 3C50 7 40 13 33 21C26 13 16 7 2 3Z" transform="translate(384 ' + (296 - i * 23) + ')" stroke-width="1.500" stroke-linejoin="round" '; h += d + 'fill="#2a312a" stroke="#2a312a"/>' + d + 'data-k="b' + i + '" fill="currentColor" stroke="currentColor"/>'; }
    h += '</g><linearGradient id="kr-gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".5" stop-color="#8a6a38"/><stop offset="1" stop-color="#e8cf95"/></linearGradient><rect x="246" y="324" width="308" height="6" rx="3" fill="url(#kr-gd)"/>' + T(417, 348, "GROUND", 13, CR, "middle", "", ls(4)) + "</g>";
    // Speedometer, with boost in its foot
    h += A("sarc", arc(400, 488, 77, -135, 135), 12);
    for (i = 0; i < 4; i++) { var q = pt(400, 491, 58, -135 + i * 90).split(" "); h += T(q[0], q[1], "", 8.5, SG, "middle", "sl" + i); }
    h += T(400, 462, "SPEED", 9.5, SG, "middle") + T(400, 501, "", 35, CR, "middle", "spd") + T(400, 518, U_.MPH(), 10, CR, "middle") +
      '<g data-k="bsg">' + T(400, 547, 'BOOST <tspan data-k="bstt" color="' + CR + '"></tspan>', 9, SG, "middle") + '<rect x="367" y="553" width="66" height="6" rx="3" fill="' + TR + '"/><rect data-k="bst" x="367" y="553" width="0" height="6" rx="3"/></g>';
    // Fuel dial: hydrogen round the left, quantum round the right
    FUELS.forEach(function (q) { h += A(q[0] + "a", q[2], 9) + T(216, q[3], q[1], 8.5, SG, "middle") + '<text x="216" y="' + q[4] + '" text-anchor="middle" font-size="15" color="' + CR + '" data-k="' + q[0] + 'c"><tspan data-k="' + q[0] + 't"></tspan><tspan font-size="9">%</tspan></text>'; });
    // G-load dial
    h += A("garc", arc(584, 498, 51, -135, 135), 9) + T(584, 483, "G-LOAD", 8.5, SG, "middle") + T(584, 507, "", 22, CR, "middle", "gt") + '<g data-k="pk"><path data-k="pkm" d="M584 440V453" stroke="#fff" stroke-width="2.500"/>' + T(584, 525, "PEAK", 7.5, SG, "middle") + T(584, 539, "", 11, CR, "middle", "pkt") + "</g>";
    // Master mode on the title pill; fill rates under it while being refuelled
    return h + T(601, 629, "", 13, CR, "middle", "mode") + T(400, 669, "", 11, GRN, "middle", "fill") + "</svg>";
  }

  function html() { return '<div class="kr-q" data-k="qfar"></div>' + shipLayer() + '<div class="kr-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false, top = U_.metric() ? 300 : 600;
    var g = { agl: CK.glide(), speed: CK.glide(), g: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.sarc)) return;
      var now = performance.now(), busy = false, k, i;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("sarc", "stroke-dasharray", sweep((g.speed.val || 0) / top * 100)); attr("garc", "stroke-dasharray", sweep((g.g.val || 0) / G.G_MAX * 100));
      FUELS.forEach(function (q) { attr(q[0] + "a", "stroke-dasharray", sweep(g[q[0]].val)); });
      attr("bst", "width", f1(0.66 * clamp(g.boost.val || 0, 0, 100)));
      if (close) for (i = 0; i < 8; i++) attr("b" + i, "opacity", Math.round(rung(gnd.state === "landed" ? 0 : g.agl.val || 0, i) * 100) / 100);
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, v = num(s.speed) ? Math.abs(U_.spd(s.speed)) : null;
      gnd = CK.ground(s); close = landing(gnd, close); top = scale(v || 0, top);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.speed, v, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--kr-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves aside, smaller
      show("cruise", !close); show("land", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(505 206) scale(" + SMALL + ") translate(-400 -228)" : ""); attr("craft", "stroke-width", close ? 9.6 : 7); attr("hullg", "transform", close ? "translate(97 -66)" : "");
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? AM : "url(#kr-shp)");
      text("hullt", pct(hull)); attr("hullc", "color", lv === "bad" ? R : lv === "warn" ? AM : CR); text("note", (d.note || (hull === null ? "No hull data" : "")).toUpperCase());
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("on_" + f, !!p); attr("on_" + f, "stroke-dasharray", q[0]); attr("on_" + f, "stroke-dashoffset", q[1]); attr("on_" + f, "stroke", l === "bad" ? R : l === "warn" ? AM : MT);
      });
      show("ring", !d.hideShields);
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3) + '" y="' + f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 5) + '" width="6" height="10" rx="2" fill="' + (move ? AM : INK) + '" stroke="' + MT + '" stroke-width=".8"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "kr-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing
      if (close) {
        var land = gnd.state === "landed", c = land ? MT : gnd.state === "low" ? R : AM, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", String(land ? 0 : Math.round(U_.h(gnd.ft)))); text("sink", land ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "color", gt[1]);
        attr("lchip", "fill", c); attr("ln", "color", c); attr("lc", "color", c);
      }
      // Height above ground, altitude (in the height-warning colours, zones in gauge.js), climb rate, heading
      show("far", gnd.state === "far"); if (gnd.state === "far") text("aglt", feet(gnd.ft / G.FT));
      show("altg", hasAlt); show("vsg", num(s.vsi)); if (hasAlt) { text("altt", feet(s.altitude)); attr("alttc", "color", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); text("vst", rate(s.vsi)); }
      var hd = heading(s.heading); show("hdg", num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      // Speed and boost
      text("spd", v === null ? "---" : String(Math.round(v))); [0, 1, 2, 3].forEach(function (i) { text("sl" + i, String(top / 3 * i)); });
      show("bsg", G.boostShown(s.boost)); text("bstt", pct(b.reserves) + "%"); attr("bstt", "color", b.critical ? R : CR); attr("bstt", "class", b.critical ? "kr-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : MT);
      // G-load
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; attr("garc", "stroke", gz === "bad" ? R : gz === "warn" ? AM : MT); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--");
      show("pk", num(gm.peak)); if (num(gm.peak)) { text("pkt", Math.abs(gm.peak).toFixed(1)); attr("pkm", "transform", "rotate(" + f1(-135 + 270 * clamp(Math.abs(gm.peak), 0, G.G_MAX) / G.G_MAX) + " 584 498)"); }
      // Fuel; while being refuelled, how fast and how long
      var fills = FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); attr(q[0] + "c", "color", low ? R : CR); attr(q[0] + "a", "stroke", low ? R : MT);
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean); text("fill", fills.join("     "));
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + q[0], "class", "kr-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", mm && !ms.spooled ? "kr-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, nameSize: nameSize, scale: scale, landing: landing, rung: rung, arc: arc, dash: dash, sweep: sweep, hullTop: hullTop };
});
