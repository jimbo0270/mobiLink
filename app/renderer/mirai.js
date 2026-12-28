/* Mirai Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "mirai" in config.json.
   Hull sides, bezel, bronze switch panel and title bar are one picture (img/mirai-panel.png); the see-through glass has two more
   behind the readings (img/mirai-sky.png, img/mirai-space.png). All three come from tools/make-mirai-panel.js. The readings are
   built once and then updated (see cockpit.js).
   - The glass is see-through in the game (user): a faint cloudy sky while the game sends an altitude, stars and faint nebula
     without. It must stay subtle.
   - A toggle switch and lamp for each flight indicator; fuel as white-edged coral cells.
   - Landing, from 500 ft above ground on height alone: a bright ring comes down on to a tilted scanner disc, the ground.
     (No landing lever: in the game that lever is for transforming.)
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDMirai = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#f3f6f2", MN = "#a5f7e6", BU = "#bccaff", PK = "#ff5f7e", YE = "#ffe45c", OR = "#ffb347", R = "#ff3a2e", GRN = "#8dff9d", SG = "#c0c7d0", TR = "#232b44", INK = "#0b0c0e";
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
  function nameSize(name) { return f1(Math.min(18, 375 / Math.max(1, String(name || "").length) / 0.72)); }

  // ---- Landing: half a pixel a foot, down to the disc ----
  var ENTER = CK.NEAR, LEAVE = 540, LX = 418, G0 = 384;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { return f1(G0 - clamp(ft, 0, ENTER) * 0.5); }

  // ---- Fuel: ten cells, 26.5 apart; the height of the fill's top edge, and of the top cell with fuel in it ----
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(411 - i * 26.5 - (p - i) * 17); }
  function cellY(p) { return f1(416 - Math.ceil(clamp(num(p) ? p : 0, 0, 100) / 10) * 26.5); }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 290, RAD = 116, SHIP = 0.46, SMALL = 0.25, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, cls, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (cls ? ' class="' + cls + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz, cls) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (cls ? ' class="' + cls + '"' : "") + '><tspan data-k="' + k + '"></tspan><tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan></text>";
  }
  function side(k, y, name, unit) { return '<g data-k="' + k + 'g"><path d="M134 ' + (y - 17) + 'H236" stroke="' + BU + '" stroke-opacity=".35"/>' + T(134, y, name, 12.5, BU) + N(133, y + 23, k, 22, CR, "", unit, 12) + "</g>"; }
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 574], ["qfuel", "QTM", 626]];
  function ell(y, rx, more) { return '<ellipse cx="' + LX + '" cy="' + y + '" rx="' + rx + '" ry="' + f1(rx * 0.283) + '"' + more + "/>"; }

  // What changes seldom: ship, shields, the landing scale, the switches
  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="mr" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="mr-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#aab6e8"/></linearGradient><linearGradient id="mr-cv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4c4e52"/><stop offset=".35" stop-color="#f4f5f5"/><stop offset=".7" stop-color="#6b6e73"/><stop offset="1" stop-color="#2a2c30"/></linearGradient><filter id="mr-gl" filterUnits="userSpaceOnUse" x="-100" y="-100" width="900" height="900"><feGaussianBlur stdDeviation="3"/></filter><clipPath id="mr-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += '<g data-k="scale" fill="none" stroke="#e6ecff">' + ell(G0, 138, ' stroke="' + BU + '" stroke-opacity=".45" stroke-dasharray="3 9"') + ell(G0, 118, ' fill="#0d1a3a" fill-opacity=".45" stroke="' + BU + '" stroke-width="2"') + ell(G0, 88, ' stroke="' + BU + '" stroke-opacity=".4"') +
      '<path d="M' + (LX - 118) + " " + G0 + "h54M" + (LX + 64) + " " + G0 + "h54M" + LX + " " + (G0 - 34) + "v15M" + LX + " " + (G0 + 19) + 'v15" stroke="' + BU + '" stroke-opacity=".55"/>' +
      [500, 400, 300, 200, 100].map(function (v) { var y = groundY(v); return ell(y, 46, ' stroke-opacity=".38" stroke-width="1.2"') + '<path d="M' + (LX + 54) + " " + y + 'h16" stroke-opacity=".6" stroke-width="1.3"/>' + T(LX + 76, y + 5, U_.mark(v), 14.5, "#e6ecff", "", "", "mr-s", ' stroke="none"'); }).join("") + T(LX, 445, "GROUND", 16, CR, "middle", "", "mr-w", ' stroke="none"') + "</g>";
    h += '<g data-k="craft"><g data-k="arcs" fill="none" stroke-width="9">' + Object.keys(FACES).map(function (f) {
      var d = arc(CX, CY0, RAD, FACES[f] - 37, FACES[f] + 37);
      return '<g data-k="sh_' + f + '"><path d="' + d + '" stroke="' + TR + '"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("") + '</g><path data-k="ship0"' + tr + ' fill="#2e3350" stroke="' + CR + '" stroke-width="2.5"/><g clip-path="url(#mr-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g>';
    // Toggle switches: the lever flips up when on; midway when armed but not active
    LAMPS.forEach(function (q, i) {
      var x = f1(166 + i * 66.9), t = '" x="' + x + '" y="541" font-size="10.5" text-anchor="middle"';
      h += '<g data-k="l_' + q[0] + '" class="mr-l"><text class="mr-w mr-gl' + t + ' filter="url(#mr-gl)"' + (i ? "" : ' data-k="cpl2"') + ">" + q[1] + '</text><text class="mr-w mr-tx' + t + (i ? "" : ' data-k="cpl"') + ">" + q[1] + '</text><g transform="translate(' + x + ' 575)"><path class="mr-lv" d="M-3 0L-5 -19a5 5 0 0 1 10 0L3 0Z" fill="url(#mr-cv)" stroke="#0c0c0d"/><circle class="mr-mid" r="5.5" fill="url(#mr-cv)" stroke="#0c0c0d"/><rect class="mr-gw" x="-10" y="35" width="20" height="8" rx="1.5" filter="url(#mr-gl)"/><rect class="mr-lp" x="-10" y="35" width="20" height="8" rx="1.5"/></g></g>';
    });
    return h + "</svg>";
  }

  function liveLayer() {
    var h = '<svg class="mr" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs>' + FUELS.map(function (q) { return '<clipPath id="mr-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="' + (q[2] - 4) + '" y="411" width="50" height="300"/></clipPath><clipPath id="mr-' + q[0] + '2"><rect data-k="' + q[0] + 'o" x="' + (q[2] - 4) + '" y="416" width="50" height="300"/></clipPath>'; }).join("") + "</defs>";
    // Left: speed, then the height readings while there are any
    h += T(134, 143, "SPEED", 14, BU, "", "", "mr-s") + T(132, 190, "", 54, CR, "", "spd", "mr-s") + T(134, 208, U_.MPH(), 13, SG) + side("alt", 256, "ALTITUDE", U_.FT()) + side("agl", 312, "ABOVE GROUND", U_.FT()) + side("vs", 368, "CLIMB", U_.FTS());
    h += '<g data-k="hdg">' + T(392, 138, "HDG", 13, BU, "end", "", "mr-s") + N(400, 139, "hdt", 20, CR, "", " ", 14) + "</g>";
    // Hull (moves aside with the ship), and why something is missing
    h += T(393, 440, "HULL", 14, BU, "end", "hulln", "mr-s") + N(401, 441, "hull", 24, CR, "", "%", 24, "mr-s") + T(400, 452.5, "", 10.5, SG, "middle", "note");
    // Landing: the number on the left, the ring over the disc
    h += '<g data-k="land"><rect data-k="lchip" x="134" y="232" width="122" height="26"/>' + T(195, 250, "", 14.5, INK, "middle", "lname", "mr-w") + T(131, 316, "", 64, MN, "", "ln", "mr-b") + T(134, 336, U_.TOGO(), 14, CR, "", "", "mr-s") + T(133, 358, "", 17, CR, "", "sink") + T(134, 378, "", 14, GRN, "", "gears", "mr-b") +
      '<g data-k="lc"><rect data-k="beam" x="' + (LX - 46) + '" y="' + G0 + '" width="92" height="0" fill="currentColor" opacity=".17"/>' + ell(G0, 46, ' fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2"') +
      '<g data-k="mark" transform="translate(0 0)">' + ell(0, 46, ' fill="none" stroke="currentColor" stroke-width="13" opacity=".28"') + ell(0, 46, ' fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="4.5"') + ell(0, 46, ' fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"') + "</g></g></g>";
    // Fuel cells
    FUELS.forEach(function (q) {
      var x = q[2], cells = "", fill = "", i;
      for (i = 0; i < 10; i++) { cells += "M" + x + " " + (392 - i * 26.5) + "h40v21h-40z"; fill += "M" + (x + 2) + " " + (394 - i * 26.5) + "h36v17h-36z"; }
      h += N(x + 20, 143, q[0] + "t", 17, CR, "middle", "%", 17, "mr-s") + '<path d="' + cells + '" fill="#0b1020" fill-opacity=".45" stroke="#a5b1ec" stroke-width="1.3" stroke-linejoin="round"/><path clip-path="url(#mr-' + q[0] + '2)" d="' + cells + '" fill="none" stroke="#ffe9ee" stroke-width="1.5" stroke-linejoin="round"/><path data-k="' + q[0] + 'l" clip-path="url(#mr-' + q[0] + ')" d="' + fill + '"/>' +
        '<rect x="' + (x - 3) + '" y="421" width="46" height="22" rx="3" fill="#4a5094" stroke="' + PK + '" stroke-width="1.2"/>' + T(x + 20, 436.5, q[1], 12.5, CR, "middle", "", "mr-s");
    });
    h += '<g data-k="fillg">' + T(134, 438, "", 12, GRN, "", "fill0", "mr-s") + T(134, 452, "", 12, GRN, "", "fill1", "mr-s") + "</g>";
    // G-load, and boost while it is in use or refilling
    h += '<path d="M134 456H666" stroke="' + BU + '" stroke-opacity=".35"/>' + T(134, 478, "G-LOAD", 13.5, BU, "", "", "mr-s") + T(192, 478, "", 12.5, SG, "", "pk") + N(386, 479, "gt", 20, CR, "end", "G", 12, "mr-s") + '<rect x="134" y="486" width="252" height="8" fill="' + TR + '"/><rect data-k="gb" x="134" y="486" width="0" height="8"/><path d="M218 497H285" stroke="' + OR + '" stroke-width="2"/><path d="M286 497H386" stroke="' + R + '" stroke-width="2"/><path data-k="gm" d="M0 483v14" stroke="#fff" stroke-width="2.5"/>' +
      '<g data-k="bsg">' + T(414, 478, "BOOST", 13.5, BU, "", "", "mr-s") + N(666, 479, "bstt", 20, CR, "end", "%", 20, "mr-s") + '<rect x="414" y="486" width="252" height="8" fill="' + TR + '"/><rect data-k="bst" x="414" y="486" width="0" height="8"/></g>';
    return h + T(575, 663, "", 15, MN, "middle", "mode", "mr-s") + "</svg>";
  }

  function html() { return '<div class="mr-bg"></div><div class="mr-bg mr-sky" data-k="sky"></div><div class="mr-q" data-k="qfar"></div>' + shipLayer() + '<div class="mr-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(2.52 * clamp(g.boost.val || 0, 0, 100))); attr("gb", "width", f1(252 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); attr(q[0] + "o", "y", cellY(g[q[0]].val)); });
      if (close) { var y = groundY(gnd.state === "landed" ? 0 : g.agl.val || 0); attr("mark", "transform", "translate(0 " + y + ")"); attr("beam", "y", y); attr("beam", "height", f1(G0 - y)); }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on, bs = G.boostShown(s.boost);
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--mr-name", nameSize(n) + "px"); });
      attr("sky", "class", "mr-bg mr-sky" + (hasAlt || gnd.state === "landed" ? " on" : "")); // behind the glass
      // Layout: while landing, the ship moves to the lower left, small
      show("land", close); show("scale", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(172 421) scale(" + SMALL + ") translate(-400 -290)" : ""); attr("arcs", "stroke-width", close ? 16 : 9);
      attr("hulln", "x", close ? 212 : 393); attr("hulln", "y", close ? 415 : 440); attr("hulln", "font-size", close ? 12 : 14); attr("hulln", "text-anchor", close ? "start" : "end");
      attr("hullc", "x", close ? 211 : 401); attr("hullc", "y", close ? 435 : 441); attr("hullc", "font-size", close ? 18 : 24); attr("hullu", "font-size", close ? 18 : 24);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#mr-shp)");
      text("hull", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR); text("note", close ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("ar_" + f, !!p);
        attr("ar_" + f, "stroke-dasharray", q[0]); attr("ar_" + f, "stroke-dashoffset", q[1]); attr("ar_" + f, "stroke", l === "bad" ? R : l === "warn" ? OR : MN);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 5.5) + '" width="7" height="11" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : MN) + '" stroke-width="1.2"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "mr-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing: mint, red below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : MN, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); attr("ln", "fill", c); attr("lc", "color", c);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", !close && num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      show("altg", hasAlt && !close); if (hasAlt) { text("alt", feet(s.altitude)); attr("altc", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); text("vs", rate(s.vsi));
      // Speed, boost, G-load
      text("spd", speed(U_.spd(s.speed)));
      show("bsg", bs); text("bstt", pct(b.reserves)); attr("bsttc", "fill", b.critical ? R : CR); attr("bsttc", "class", "mr-s" + (b.critical ? " mr-blink" : "")); attr("bst", "fill", b.critical || b.reserves < 20 ? R : BU);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? R : gz === "warn" ? OR : ""; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gtc", "fill", gc || CR); attr("gb", "fill", gc || MN);
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(134 + 252 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel (low is amber: red is too close to the coral); while being refuelled, how fast and how long
      var fills = FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); attr(q[0] + "tc", "fill", low ? OR : CR); attr(q[0] + "l", "fill", low ? OR : PK);
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean);
      text("fill1", fills.pop() || ""); text("fill0", fills.pop() || ""); show("fillg", !close || !bs); attr("fillg", "transform", close ? "translate(280 41)" : ""); // while landing, in the place of the boost bar
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) { text("cpl", dc ? "DCPL" : "CPLD"); text("cpl2", dc ? "DCPL" : "CPLD"); } attr("l_" + q[0], "class", "mr-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", "mr-s" + (mm && !ms.spooled ? " mr-blink" : ""));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, fuelY: fuelY, cellY: cellY, dash: dash, hullTop: hullTop };
});
