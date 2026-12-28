/* RSI Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "rsi" in config.json. The black housing
   and slate screen are one picture (img/rsi-panel.png, made by tools/make-rsi-panel.js); the readings on top are built once
   and then updated (see cockpit.js).
   - Kept uncluttered (user): plain text labels, small lamps, and nothing shown without a reading. In space there is no
     altitude, landing display, vertical speed or air density; above 500 ft the height above ground is only a number; below
     it the landing display comes up. The ship never moves when these come and go.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDRsi = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var LI = "#cfc9ee", W = "#f7f6ff", DM = "#8e8ba2", GH = "#454759", OR = "#e8941f", OL = "#ffc78a", AM = "#f5a93c", YE = "#f3e05a", R = "#f4503f", BL = "#a9c9f7", INK = "#15161e", PD = "#333544", CHIP = "#eceafc", GRN = "#6fe0a0";
  var ZONE = { hi: BL, z1: YE, z2: OR, z3: R };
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
  function zeros(v) { return "0000".slice(Math.min(4, String(Math.round(Math.abs(v))).length)); } // dimmed leading zeros, four digits
  function heading(h) { if (!num(h)) return ["---", ""]; h = (Math.round(h) % 360 + 360) % 360; return [h + "\u00B0", ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]]; }

  // ---- Scales ----
  var AY0 = 376, AY1 = 182, GY0 = 334, GY5 = 222, X0 = 153, BW = 316, PILLS = 10;
  function altY(ft) { return f1(AY0 - clamp((Math.log(Math.max(ft, 10)) / Math.LN10 - 1) / 5, 0, 1) * (AY0 - AY1)); }
  function groundY(ft) { return f1(GY0 - clamp(ft, 0, 500) / 500 * (GY0 - GY5)); }
  function gX(g) { return f1(X0 + BW * clamp(Math.abs(g), 0, G.G_MAX) / G.G_MAX); }
  function pills(p) { return !num(p) || p <= 0 ? 0 : clamp(Math.round(p / PILLS), 1, PILLS); } // lit bars out of ten

  // ---- Ship and shields: a solid angled bar per face, lit from the middle outwards ----
  var CX = 372, CY = 244, SHIP = 0.4, FACES = { front: 0, right: 90, back: 180, left: 270 };
  var FACE = "M" + (CX - 62) + " " + (CY - 80) + "L" + (CX - 42) + " " + (CY - 98) + "H" + (CX + 42) + "L" + (CX + 62) + " " + (CY - 80);
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '"' + (more || "") + "/>"; }
  function B(x, y, w, h, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || "") + "/>"; }
  function ls(v) { return ' letter-spacing="' + v + '"'; }
  function L(x, y, s, a, k, z) { return T(x, y, s, z || 13, LI, a, k, ls(1)); }
  // A reading with its unit after it
  function U(x, y, z, k, unit, uz, a) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + W + '"' + (a ? ' text-anchor="' + a + '"' : "") + ' data-k="' + k + 'c"><tspan data-k="' + k + '"></tspan><tspan dx="3" font-size="' + uz + '" fill="' + LI + '"' + (unit ? "" : ' data-k="' + k + 'u"') + ">" + unit + "</tspan></text>"; }
  function oct(x, y, w, h, c) { return "M" + f1(x + c) + " " + y + "H" + f1(x + w - c) + "L" + (x + w) + " " + f1(y + c) + "V" + f1(y + h - c) + "L" + f1(x + w - c) + " " + f1(y + h) + "H" + f1(x + c) + "L" + x + " " + f1(y + h - c) + "V" + f1(y + c) + "Z"; }

  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];
  var FUELS = [["fuel", 552, "HYDRO"], ["qfuel", 616, "QTM"]];
  function pillY(i) { return f1(539 - i * 12.4); }

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="rs" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="rs-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6e6ff"/><stop offset="1" stop-color="#86aeea"/></linearGradient><clipPath id="rs-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += Object.keys(FACES).map(function (f) {
      return '<g data-k="sh_' + f + '" fill="none" stroke-width="9" transform="rotate(' + FACES[f] + " " + CX + " " + CY + ')"><path d="' + FACE + '" stroke="' + PD + '"/><path data-k="on_' + f + '" d="' + FACE + '" pathLength="100"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="' + PD + '" stroke="' + LI + '" stroke-opacity=".7" stroke-width="2.4"/><g clip-path="url(#rs-lit)"><path data-k="ship1"' + tr + ' stroke="' + W + '" stroke-width="3"/></g><g data-k="gear"></g></svg>';
  }

  function liveLayer() {
    var i, h = '<svg class="rs" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><linearGradient id="rs-bst" x1="' + X0 + '" y1="0" x2="' + (X0 + BW) + '" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + R + '"/><stop offset=".14" stop-color="' + R + '"/><stop offset=".2" stop-color="' + BL + '"/><stop offset=".55" stop-color="#dbe8ff"/><stop offset=".85" stop-color="#dbe8ff"/><stop offset="1" stop-color="#5fdca6"/></linearGradient>' +
      '<clipPath id="rs-pad"><path d="M166 348H232L246 378H152Z"/></clipPath><clipPath id="rs-chv"><rect data-k="chv" x="200" width="24" y="345" height="0"/></clipPath></defs>';
    // Lamps and master mode
    LAMPS.forEach(function (k, n) {
      var y = 133 + n * 22;
      h += '<g data-k="l_' + k + '" class="rs-l"><rect x="608" y="' + (y - 0.5) + '" width="44" height="16"/>' + T(645, y + 11.5, LAMP_TEXT[n], 10.6, "", "end", n ? "" : "cpl", ls(0.3)).replace(' fill=""', "") + '<path d="M650 ' + (y + 2) + "V" + (y + 13) + '"/></g>';
    });
    h += T(651.5, 327, "", 14, W, "end", "mode", ls(0.8) + ' font-weight="700"');
    // Hull
    h += L(324, 375, "HULL") + '<text x="371" y="375.500" font-size="24" fill="' + W + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="15" fill="' + LI + '" dx="2">%</tspan></text>' + T(505, 364, "", 10.5, LI, "end", "note1") + T(505, 377, "", 10.5, LI, "end", "note2");
    // Height above ground, and the landing display
    h += '<g data-k="far">' + T(153, 147, "ABOVE GND " + U_.FT(), 13, LI, "", "", ls(0.6)) + T(153, 173, "", 20, W, "", "aglt") + "</g>" +
      '<g data-k="land"><rect data-k="lchip" x="153" y="132" width="92" height="20"/>' + T(199, 147.2, "", 14.5, INK, "middle", "lname", ls(1.4) + ' font-weight="700"') +
      '<text x="153" y="179.500" font-size="27" font-weight="700" data-k="lft"><tspan data-k="lz" fill="' + GH + '"></tspan><tspan data-k="ln"></tspan></text><rect data-k="lunit" x="222" y="163" width="23" height="17"/>' + T(233.5, 175.8, U_.FT(), 12, INK, "middle", "", ' font-weight="700"') + T(199, 198.5, "", 14.5, W, "middle", "sink") +
      P("M162 222V334M162 222h7M162 250h4M162 278h7M162 306h4M162 334h7", LI, 1.5) + T(172, 226.5, U_.mark(500), 11.5, LI) + T(172, 282.5, U_.mark(250), 11.5, LI) + T(172, 338.5, "0", 11.5, LI) + '<g clip-path="url(#rs-pad)">' + B(150, 346, 100, 34, "#23222b");
    for (i = 0; i < 9; i++) h += '<path d="M' + (132 + i * 16) + " 380L" + (150 + i * 16) + " 346h8L" + (140 + i * 16) + ' 380Z" fill="#d9d4c6"/>';
    h += "</g>" + P("M166 348H232L246 378H152Z", W, 1.6) + B(162, 356, 74, 15, INK) + T(199, 368.5, "GROUND", 13, W, "middle", "", ls(1.4) + ' font-weight="700"') + '<g clip-path="url(#rs-chv)"><path data-k="chev" fill="none" stroke-width="3" d="';
    for (i = 0; i < 10; i++) h += "M203 " + f1(338.5 - i * 11) + "L212 " + f1(345 - i * 11) + "L221 " + f1(338.5 - i * 11);
    h += '"/></g><g data-k="mark"><circle cx="212" cy="0" r="11.5" fill="#20242f" stroke="currentColor" stroke-width="2.6"/><path d="M212 -7.500L218 5L212 2.300L206 5Z" fill="currentColor"/></g></g>';
    // Altitude
    h += '<g data-k="altg">' + T(542, 147, "ALTITUDE " + U_.FT(), 13, LI, "middle", "", ls(0.5)) + T(542, 173, "", 20, W, "middle", "altt") + B(524, AY1, 14, AY0 - AY1, PD) + '<rect data-k="alt" x="524" width="14" y="' + AY0 + '" height="0"/>' +
      [[10, "10"], [100, "100"], [1e3, "1K"], [1e4, "10K"], [1e5, "100K"], [1e6, "1M"]].map(function (q, n) { return P("M541 " + altY(q[0]) + "h6", LI, 1.3) + T(551, f1(altY(q[0]) + (n === 5 ? 8 : n ? 4 : 1)), U_.mark(q[1]), 12, LI); }).join("") +
      [[15000, YE], [10000, OR], [5000, R]].map(function (q) { return P("M515 " + altY(q[0]) + "h7", q[1], 2.6); }).join("") + '<g data-k="altm"><path d="M514 -5L522 0L514 5Z" fill="' + W + '"/>' + P("M522 0H539", W, 2.4) + "</g></g>";
    // Speed, in its own frame (user: it stands apart from the rest)
    h += '<path d="M161 400H461L469 408V447L461 455H161L153 447V408Z" fill="#0d0f15" stroke="' + LI + '" stroke-opacity=".45" stroke-width="1.2"/>' + P("M153 418V408L161 400H175M447 400H461L469 408V418M469 437V447L461 455H447M175 455H161L153 447V437", W, 2.2) + T(168, 433, "SPEED", 15, LI, "", "", ls(1.5)) + T(424, 443, U_.MPH(), 13, LI, "", "", ls(0.4)) +
      '<text x="415" y="444" text-anchor="end" font-size="48" fill="' + W + '"><tspan data-k="spz" fill="' + GH + '"></tspan><tspan data-k="spd"></tspan></text>';
    // Boost
    h += L(X0, 483, "BOOST", "", "bstn") + T(469, 483.5, "", 21, W, "end", "bstt") + B(X0, 491, BW, 14, PD) + '<rect data-k="bst" x="' + X0 + '" y="491" width="0" height="14" fill="url(#rs-bst)"/><rect data-k="bstm" x="-1" y="487" width="3" height="22" fill="' + W + '"/>';
    // G-load
    h += L(X0, 543, "G-LOAD") + '<g data-k="pk">' + T(236, 543, "PEAK", 12, LI, "", "", ls(0.6)) + T(272, 543.5, "", 15, W, "", "pkt") + '<path data-k="pkm" d="M-5 548.500h10l-5 7z" fill="' + W + '"/></g>' + U(469, 545.5, 21, "gt", "G", 14, "end") + B(X0, 555, BW, 13, PD) + '<rect data-k="gbar" x="' + X0 + '" y="555" width="0" height="13"/>' + P("M" + gX(5) + " 570.500H" + gX(9), OR, 2.6) + P("M" + gX(9) + " 570.500H469", R, 2.6);
    for (i = 1; i < 15; i++) h += P("M" + gX(i) + " " + (i % 5 ? 563 : 555) + "V568", "#20242f", 1.5);
    h += [0, 5, 10, 15].map(function (v) { return T(gX(v), 584, v, 12.5, LI, v ? (v === 15 ? "end" : "middle") : ""); }).join("");
    // Fuel: ten bars a tank
    FUELS.forEach(function (q) {
      h += L(q[1], 415, q[2], "middle"); for (i = 0; i < PILLS; i++) h += '<path data-k="' + q[0] + i + '" d="' + oct(q[1] - 15, pillY(i), 30, 10.3, 2.7) + '"/>';
      h += '<path data-k="' + q[0] + 'p" d="M' + (q[1] - 24) + ' .2l7 5l-7 5z" fill="' + W + '"/><text x="' + q[1] + '" y="572" text-anchor="middle" font-size="19" fill="' + W + '" data-k="' + q[0] + 'c"><tspan data-k="' + q[0] + 't"></tspan><tspan font-size="13" fill="' + LI + '" dx="1">%</tspan></text>';
    });
    // Lesser readings along the foot; they make way for the fuel rates while being refuelled
    function low(x, l, k, u, w) { return T(x, 610, l, 12, DM, "", "", ls(0.6)) + U(x + w + 7, 610.5, 14, k, u, 11); }
    return h + '<g data-k="strip"><g data-k="vsg">' + low(153, "V/S", "vst", U_.FTS(), 28) + '</g><g data-k="hdg">' + low(352, "HDG", "hdt", "", 30) + '</g><g data-k="airg">' + low(526, "AIR", "airt", "KG/M\u00B3", 28) + "</g></g>" + T(153, 610.5, "", 14, GRN, "", "fuelr") + T(647, 610.5, "", 14, GRN, "end", "qfuelr") + "</svg>";
  }

  function html() { return '<div class="rs-q" data-k="qfar"></div>' + shipLayer() + '<div class="rs-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" };
    var g = { alt: CK.glide(), agl: CK.glide(), g: CK.glide(), boost: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.alt)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      if (num(g.alt.val)) { var y = altY(g.alt.val); attr("alt", "y", y); attr("alt", "height", f1(AY0 - y)); attr("altm", "transform", "translate(0 " + y + ")"); }
      attr("gbar", "width", f1(gX(g.g.val || 0) - X0));
      var b = num(g.boost.val) ? f1(BW * clamp(g.boost.val, 0, 100) / 100) : 0; attr("bst", "width", b); attr("bstm", "transform", "translate(" + f1(X0 + b) + " 0)");
      if (gnd.state !== "none" && gnd.state !== "far") {
        var m = gnd.state === "landed" ? GY0 : groundY(num(g.agl.val) ? g.agl.val : 0);
        attr("mark", "transform", "translate(0 " + m + ")"); attr("chv", "y", f1(m + 13)); attr("chv", "height", m > 325 ? 0 : f1(345 - m - 13)); // no sliver of an arrow at the very bottom
      }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuel(k, name, p, r, trend) {
      var f = trend && num(p) && num(r) && r >= 0.5 ? trend(p, r) : "", low = num(p) && p < 20, n = pills(p); // f: being refuelled
      text(k + "r", f ? name + " " + f.toUpperCase() : ""); text(k + "t", pct(p)); attr(k + "c", "fill", low ? R : W);
      set("n:" + k, n + (low ? "!" : ""), function () {
        for (var i = 0; i < PILLS; i++) { var e = K[k + i], c = i < n ? (low ? R : BL) : PD; e.setAttribute("fill", c); e.setAttribute("stroke", i === n - 1 ? W : i < n ? c : i < 2 ? "#8a4a45" : PD); e.setAttribute("stroke-width", i === n - 1 ? 2 : 0.8); }
        if (n) K[k + "p"].setAttribute("transform", "translate(0 " + pillY(n - 1) + ")");
      });
      show(k + "p", n > 0);
      return !!f;
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {};
      gnd = CK.ground(s);
      CK.aim(g.alt, hasAlt ? s.altitude * G.FT : null, now); CK.aim(g.agl, gnd.ft, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull), note = d.note || (hull === null ? "No hull data" : "");
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? AM : "url(#rs-shp)");
      text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? AM : W);
      note = note.toUpperCase().replace(/^(NO OUTLINE|OUTLINE FILE)\s/, "$1|").split("|"); text("note1", note[1] ? note[0] : ""); text("note2", note[1] || note[0]);
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(v || 0), q = dash(v || 0);
        show("sh_" + f, !d.hideShields && !(any && v === null)); show("on_" + f, !!v); attr("on_" + f, "stroke-dasharray", q[0]); attr("on_" + f, "stroke-dashoffset", q[1]); attr("on_" + f, "stroke", l === "bad" ? R : l === "warn" ? AM : BL);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return B(f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5), f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 6), 7, 12, INK, ' rx="1" stroke="' + (move ? AM : W) + '" stroke-width="1"');
        }).join("") : "";
        K.gear.setAttribute("class", move ? "rs-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Ground: nothing without a reading, a number when high, the landing display below 500 ft
      var st = gnd.state, land = st === "landed", close = st === "near" || st === "low", c = land ? CHIP : st === "low" ? R : AM, ft = gnd.ft === null || land ? 0 : gnd.ft;
      show("far", st === "far"); if (st === "far") text("aglt", feet(ft / G.FT));
      show("land", land || close);
      if (land || close) {
        text("lname", land ? "LANDED" : "LANDING"); text("lz", zeros(U_.h(ft))); text("ln", String(Math.round(U_.h(ft)))); text("sink", land ? "" : rate(s.vsi, " ") + " " + U_.FTS());
        attr("lchip", "fill", c); attr("lunit", "fill", c); attr("ln", "fill", c); attr("chev", "stroke", c); attr("mark", "color", c);
      }
      // Altitude: the bar takes the height-warning colours near the ground (zones in gauge.js)
      show("altg", hasAlt); if (hasAlt) { text("altt", feet(s.altitude)); attr("alt", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || BL); }
      // Speed, boost, G-load
      var v = num(s.speed) ? Math.round(Math.abs(U_.spd(s.speed))) : null; text("spd", v === null ? "---" : String(v)); text("spz", v === null ? "" : zeros(v));
      text("bstt", num(b.reserves) ? pct(b.reserves) + "%" : "--"); attr("bstt", "fill", b.critical ? R : W); attr("bstt", "class", b.critical ? "rs-blink" : ""); attr("bstn", "fill", b.engaged ? OL : LI); show("bstm", num(b.reserves));
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; attr("gbar", "fill", gz === "bad" ? R : gz === "warn" ? OR : OL); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--");
      show("pk", num(gm.peak)); if (num(gm.peak)) { text("pkt", Math.abs(gm.peak).toFixed(1)); attr("pkm", "transform", "translate(" + gX(gm.peak) + " 0)"); }
      // Fuel, and the line along the foot
      var fill = FUELS.map(function (q) { return fuel(q[0], q[2], s[q[0]], r[q[0]], d.trend); }), hd = heading(s.heading);
      show("strip", !fill[0] && !fill[1]); show("vsg", hasAlt && num(s.vsi)); show("airg", hasAlt && num(s.density)); show("hdg", num(s.heading));
      attr("hdg", "transform", hasAlt ? "" : "translate(-199 0)"); text("vst", rate(s.vsi)); text("airt", num(s.density) ? s.density.toFixed(2) : ""); text("hdt", hd[0]); text("hdtu", hd[1]);
      // Lamps
      var fl = s.ifcs || {}, m = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[m.mode];
      LAMPS.forEach(function (k, i) { var q = d.ind(fl[k]), dc = !i && q === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + k, "class", "rs-l " + (dc ? "warn" : q)); });
      text("mode", mm || "--"); attr("mode", "class", mm && !m.spooled ? "rs-blink" : "");
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, zeros: zeros, heading: heading, altY: altY, groundY: groundY, gX: gX, pills: pills, dash: dash, hullTop: hullTop };
});
