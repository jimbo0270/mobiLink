/* Consolidated Outland Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "outland" in config.json.
   The dark dash, lit seams, line-drawn panels and empty fuel capsules are one picture (img/outland-panel.png, made by
   tools/make-outland-panel.js); the readings on top are built once and then updated (see cockpit.js).
   - From the Nomad's cockpit: slide switches for what stays on, square keys for what is pressed once (outland.css), panel
     names set into their outlines, wide square lettering.
   - Fuel has a panel of its own; the title is a small tab (user).
   - The landing display comes up below 500 ft above ground, on height alone.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDOutland = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#f4f6f1", LM = "#dcf352", TE = "#45dccd", SG = "#a9b4b6", YE = "#ffe45c", OR = "#ffae3b", R = "#ff5147", GRN = "#74eea6", TR = "#2b3234", INK = "#101312", WH = "#e9eef0";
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
  function speed(v) { return num(v) ? String(Math.round(Math.abs(v))) : "---"; }
  function nameSize(name) { return f1(Math.min(21, 345 / Math.max(1, String(name || "").length) / 0.8)); }

  // ---- Landing: on height alone, whatever the gear does ----
  var ENTER = CK.NEAR, LEAVE = 540, BOT = 380;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }
  function groundY(ft) { return f1(BOT - clamp(ft, 0, ENTER) * 0.48); }

  // ---- Fuel: ten capsules, 20 high and 31 apart, filled from the bottom; the height of the fill's top edge ----
  function fuelY(p) { p = clamp(num(p) ? p : 0, 0, 100) / 10; var i = Math.min(9, Math.floor(p)); return f1(468 - i * 31 - (p - i) * 20); }

  // ---- Ship and shields: an arc per face, lit from the middle outwards ----
  var CX = 400, CY0 = 273, RAD = 116, SHIP = 0.46, SMALL = 0.348, FACES = { front: 0, right: 90, back: 180, left: 270 };
  function pt(cx, cy, r, a) { return f1(cx + r * Math.sin(a * Math.PI / 180)) + " " + f1(cy - r * Math.cos(a * Math.PI / 180)); }
  function arc(cx, cy, r, a, b) { return "M" + pt(cx, cy, r, a) + "A" + r + " " + r + " 0 " + (Math.abs(b - a) > 180 ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(cx, cy, r, b); }
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY0 + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function N(x, y, k, z, c, a, unit, uz) { // a number and its unit: <k>c is the whole, <k> the number, <k>u the unit
    return '<text data-k="' + k + 'c" x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + '><tspan data-k="' + k + '"></tspan>' + (uz ? '<tspan data-k="' + k + 'u" dx="' + (unit === "%" ? 0 : 4) + '" font-size="' + uz + '" fill="' + (unit === "%" ? "inherit" : SG) + '">' + unit + "</tspan>" : "") + "</text>";
  }
  function side(k, y, name, unit) { return '<g data-k="' + k + 'g"><path d="M136 ' + (y - 9) + "V" + (y + 24) + '" stroke="' + LM + '" stroke-width="2"/>' + T(146, y, name, 10.5, SG) + N(145, y + 22, k, 17, CR, "", unit, 10) + "</g>"; }
  var LAMPS = [["coupled", "CPLD"], ["gsafe", "GSAF"], ["esp", "ESP"], ["stability", "STAB"], ["gravComp", "GCMP"], ["cruise", "CRUISE"], ["speedLimiter", "SPDLM"], ["proximity", "PROX"]];
  var FUELS = [["fuel", "HYDRO", 565], ["qfuel", "QTM", 623]];

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY0 - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="ol" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="ol-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#a9b6b4"/></linearGradient><clipPath id="ol-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs><g data-k="craft">';
    h += Object.keys(FACES).map(function (f) {
      var d = arc(CX, CY0, RAD, FACES[f] - 33, FACES[f] + 33);
      return '<g data-k="sh_' + f + '" fill="none" stroke-width="10"><path d="' + d + '" stroke="' + TR + '"/><path data-k="ar_' + f + '" d="' + d + '" pathLength="100"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="#1d2425" stroke="' + WH + '" stroke-width="2.5"/><g clip-path="url(#ol-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g></svg>';
  }

  function liveLayer() {
    var h = '<svg class="ol" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><pattern id="ol-ht" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="4.5" height="9" fill="' + WH + '"/></pattern>' +
      '<clipPath id="ol-g"><rect x="136" y="471" width="184" height="9" rx="4.5"/></clipPath><clipPath id="ol-b"><rect x="336" y="471" width="184" height="9" rx="4.5"/></clipPath>' +
      FUELS.map(function (q) { return '<clipPath id="ol-' + q[0] + '"><rect data-k="' + q[0] + 'y" x="' + q[2] + '" y="468" width="44" height="320"/></clipPath>'; }).join("") + "</defs>";
    // Left: speed, then the height readings while there are any
    h += '<path d="M136 131V196" stroke="' + LM + '" stroke-width="2"/>' + T(146, 141, "SPEED", 11.5, SG) + T(144, 178, "", 35, LM, "", "spd") + T(146, 196, U_.MPH(), 10.5, SG) + side("alt", 246, "ALTITUDE", U_.FT()) + side("agl", 304, "ABOVE GROUND", U_.FT()) + side("vs", 362, "CLIMB", U_.FTS());
    h += '<g data-k="hdg">' + T(394, 135, "HDG", 10.5, SG, "end") + N(401, 136, "hdt", 16, CR, "", " ", 12) + "</g>";
    // Hull (moves aside with the ship), and why something is missing
    h += T(393, 420, "HULL", 11, SG, "end", "hulln") + N(402, 421, "hull", 19, CR, "", "%", 12) + T(400, 433, "", 9, SG, "middle", "note");
    // Landing: a tall slide switch whose knob comes down to the ground
    h += '<g data-k="land"><path data-k="lchip" d="M262 162H386L375 187H262Z"/>' + T(320, 179.5, "", 14, INK, "middle", "lname") + T(257, 254, "", 53, LM, "", "ln") + T(262, 284, U_.TOGO(), 12, CR) + T(261, 324, "", 18, CR, "", "sink") + T(262, 356, "", 13, GRN, "", "gears") +
      '<rect x="466" y="125" width="30" height="270" rx="15" fill="#050707" stroke="' + WH + '" stroke-width="1.6"/>' + [100, 200, 300, 400, 500].map(function (v) { var y = groundY(v); return '<path d="M455 ' + y + 'h7" stroke="' + SG + '" stroke-width="1.5"/>' + T(451, f1(y + 3.5), U_.mark(v), 9.5, SG, "end"); }).join("") +
      '<rect x="444" y="400" width="74" height="7" fill="url(#ol-ht)"/><path d="M444 398.5h74" stroke="' + WH + '" stroke-width="2"/>' + T(481, 421, "GROUND", 11.5, CR, "middle", "", ' class="ol-w"') +
      '<path data-k="beam" stroke-width="6"/><g data-k="mark"><circle r="15" opacity=".25"/><circle r="11"/><circle r="8.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5"/></g></g>';
    // Fuel, in its own panel
    FUELS.forEach(function (q) {
      h += N(q[2] + 22, 151, q[0] + "t", 15, CR, "middle", "%", 9) + '<g data-k="' + q[0] + 'l" clip-path="url(#ol-' + q[0] + ')">';
      for (var i = 0; i < 10; i++) h += '<rect x="' + (q[2] + 1) + '" y="' + (449 - i * 31) + '" width="42" height="18" rx="9"/>';
      h += "</g>";
    });
    h += T(136, 410, "", 10, GRN, "", "fill0") + T(136, 426, "", 10, GRN, "", "fill1");
    // G-load and boost
    h += T(211, 461, "", 9.5, SG, "", "pk") + T(320, 462, "", 17, CR, "end", "gt") + '<rect data-k="gb" clip-path="url(#ol-g)" x="136" y="471" width="0" height="9"/><path data-k="gm" d="M0 468v15" stroke="#fff" stroke-width="2.5"/>' +
      '<g data-k="bsg">' + T(336, 461, "BOOST", 11.5, SG) + N(520, 462, "bstt", 17, CR, "end", "%", 12) + '<rect x="336" y="471" width="184" height="9" rx="4.5" fill="' + TR + '"/><rect data-k="bst" clip-path="url(#ol-b)" x="336" y="471" width="0" height="9"/></g>';
    // Flight indicators: small slide switches
    LAMPS.forEach(function (q, i) { var x = f1(159 + i * 68.9); h += '<g data-k="l_' + q[0] + '" class="ol-l"><text x="' + x + '" y="553" font-size="10.5" text-anchor="middle"' + (i ? "" : ' data-k="cpl"') + ">" + q[1] + '</text><rect x="' + f1(x - 19) + '" y="559.5" width="38" height="15" rx="7.5"/><g class="kn"><circle class="gl" cx="' + x + '" cy="567" r="9"/><circle class="k" cx="' + x + '" cy="567" r="5.3"/></g></g>'; });
    return h + T(520, 628, "", 12.5, LM, "", "mode", ' class="ol-w"') + "</svg>";
  }

  function html() { return '<div class="ol-q" data-k="qfar"></div>' + shipLayer() + '<div class="ol-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide(), load: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.bst)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("bst", "width", f1(1.84 * clamp(g.boost.val || 0, 0, 100))); attr("gb", "width", f1(184 * clamp(g.load.val || 0, 0, 15) / 15));
      FUELS.forEach(function (q) { attr(q[0] + "y", "y", fuelY(g[q[0]].val)); });
      if (close) { var y = groundY(gnd.state === "landed" ? 0 : g.agl.val || 0); attr("mark", "transform", "translate(481 " + y + ")"); attr("beam", "d", "M481 " + y + "V394"); }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {}, on;
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now); CK.aim(g.load, num(gm.current) ? Math.abs(gm.current) : null, now);
      set("name", s.name || "", function (n) { document.documentElement.style.setProperty("--ol-name", nameSize(n) + "px"); });
      // Layout: while landing, the ship moves under the speed, smaller
      show("land", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(178 290) scale(" + SMALL + ") translate(-400 -273)" : "");
      attr("hulln", "x", close ? 172 : 393); attr("hulln", "y", close ? 358 : 420); attr("hullc", "x", close ? 180 : 402); attr("hullc", "y", close ? 359 : 421); attr("hullc", "font-size", close ? 16 : 19); attr("hullu", "font-size", close ? 10 : 12);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull);
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? OR : "url(#ol-shp)");
      text("hull", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? OR : CR); text("note", close ? "" : d.note || (hull === null ? "No hull data" : ""));
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var p = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(p || 0), q = dash(p || 0);
        show("sh_" + f, !d.hideShields && !(any && p === null)); show("ar_" + f, !!p);
        attr("ar_" + f, "stroke-dasharray", q[0]); attr("ar_" + f, "stroke-dashoffset", q[1]); attr("ar_" + f, "stroke", l === "bad" ? R : l === "warn" ? OR : LM);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5) + '" y="' + f1(CY0 + (x.y + x.h * p[1] - 200) * SHIP - 5.5) + '" width="7" height="11" rx="2" fill="' + (move ? OR : INK) + '" stroke="' + (move ? INK : LM) + '" stroke-width="1.2"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "ol-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing: lime, red below 50 ft, green when landed
      if (close) {
        var land = gnd.state === "landed", c = land ? GRN : gnd.state === "low" ? R : LM, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); text("sink", land || !num(s.vsi) ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); attr("ln", "fill", c); attr("mark", "fill", c); attr("beam", "stroke", c);
      }
      // Heading, altitude (in the height-warning colours, zones in gauge.js), height above ground, climb rate
      var hd = heading(s.heading); show("hdg", num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]); attr("hdtu", "fill", LM); set("hdgx", close, function (x) { K.hdg.setAttribute("transform", x ? "translate(-101 0)" : ""); });
      show("altg", hasAlt && !close); if (hasAlt) { text("alt", feet(s.altitude)); attr("altc", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || CR); }
      on = !close && num(gnd.ft) && gnd.state !== "none"; show("aglg", on); if (on) text("agl", feet(gnd.ft / G.FT));
      show("vsg", !close && hasAlt && num(s.vsi)); text("vs", rate(s.vsi));
      // Speed, boost, G-load
      text("spd", speed(U_.spd(s.speed)));
      show("bsg", G.boostShown(s.boost)); text("bstt", pct(b.reserves)); attr("bsttc", "fill", b.critical ? R : CR); attr("bsttc", "class", b.critical ? "ol-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : TE);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok", gc = gz === "bad" ? R : gz === "warn" ? OR : ""; text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--"); attr("gt", "fill", gc || CR); attr("gb", "fill", gc || LM);
      on = num(gm.peak); show("gm", on); text("pk", on ? "PEAK " + Math.abs(gm.peak).toFixed(1) : ""); if (on) attr("gm", "transform", "translate(" + f1(136 + 184 * clamp(Math.abs(gm.peak), 0, 15) / 15) + " 0)");
      // Fuel; while being refuelled, how fast and how long
      var fills = FUELS.map(function (q) {
        var p = s[q[0]], low = num(p) && p < 20, rt = r[q[0]], f = d.trend && num(p) && num(rt) && rt >= 0.5 ? d.trend(p, rt) : "";
        text(q[0] + "t", pct(p)); attr(q[0] + "tc", "fill", low ? R : CR); attr(q[0] + "l", "fill", low ? R : TE);
        return f ? q[1] + " " + f.toUpperCase() : "";
      }).filter(Boolean);
      text("fill1", fills.pop() || ""); text("fill0", fills.pop() || "");
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (q, i) { var o = d.ind(fl[q[0]]), dc = !i && o === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + q[0], "class", "ol-l " + (dc ? "warn" : o)); });
      text("mode", mm || "--"); attr("mode", "class", "ol-w" + (mm && !ms.spooled ? " ol-blink" : ""));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, speed: speed, nameSize: nameSize, landing: landing, groundY: groundY, fuelY: fuelY, dash: dash, hullTop: hullTop };
});
