/* Aegis Ship page: an older military maker with a modern look (user 2026-12-24, from the mockup). Shown for themes with
   "cockpit": "aegis" in config.json. The bronze gunmetal castings are one picture (img/aegis-panel.png, made by
   tools/make-aegis-panel.js); the readings on top are built once and then updated (see cockpit.js).
   - Landing: below 500 ft the heading says LANDING, with a big number and an arrow from the ship's symbol down to a bar
     marked GROUND; yellow, orange-red below 50 ft; LANDED once the game says so. The symbol is a head-up display's
     flight-path marker, not a ship, and the shield arcs are solid (user).
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDAegis = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CYAN = "#8fdbe6", W = "#eefafc", DIM = "#5f99a4", YEL = "#f3ee72", AMB = "#ffab3d", RED = "#ef3d57", LOW = "#ff6a4d", GRN = "#6fe0a0", INK = "#071014", TRK = "#12292f";
  var ZONE = { hi: CYAN, z1: YEL, z2: AMB, z3: RED };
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

  // ---- Scales ----
  var AY0 = 388, AY1 = 216, GY0 = 364, GY5 = 264, BAR = 375, GG0 = 585, GG1 = 511, BX = 243, BW = 317, FY = 585, FH = 16.5, FS = 19.17;
  function altY(ft) { return f1(AY0 - clamp((Math.log(Math.max(ft, 10)) / Math.LN10 - 1) / 5, 0, 1) * (AY0 - AY1)); }
  function groundY(ft) { return f1(GY0 - clamp(ft, 0, 500) / 500 * (GY0 - GY5)); }
  function gY(g) { return f1(GG0 - (GG0 - GG1) * clamp(Math.abs(g), 0, G.G_MAX) / G.G_MAX); }
  function fuelY(p) { // top of the light in a stack of four blocks, a quarter of the tank each
    if (!num(p) || p <= 0) return FY;
    var v = clamp(p, 0, 100) / 25, i = Math.min(3, Math.floor(v));
    return f1(FY - i * FS - (v - i) * FH);
  }

  // ---- Shields: one solid arc per face, lit from the middle outwards ----
  var CX = 390, CY = 283, SHIP = 0.41, HALF = 36, MID = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { a *= Math.PI / 180; return f1(CX + r * Math.sin(a)) + " " + f1(CY - r * Math.cos(a)); }
  function arc(face, level) { var q = HALF * clamp(level, 0, 100) / 100; return q ? "M" + pt(101, MID[face] - q) + "A101 101 0 0 1 " + pt(101, MID[face] + q) : ""; }
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '"' + (more || "") + "/>"; }
  function R(x, y, w, h, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || "") + "/>"; }
  function ls(v) { return ' letter-spacing="' + v + '"'; }
  // A reading with its unit after it
  function U(x, y, z, k, unit, uz, a, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + W + '"' + (a ? ' text-anchor="' + a + '"' : "") + ' data-k="' + k + 'c"' + (more || "") + '><tspan data-k="' + k + '"></tspan><tspan dx="3" font-size="' + uz + '" fill="' + CYAN + '">' + unit + "</tspan></text>"; }

  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];
  var FUELS = [["fuel", 396, "HYDRO"], ["qfuel", 468, "QTM"]], SHAPES = ["ship0", "ship1"];

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="ag" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="ag-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9f0f7"/><stop offset="1" stop-color="#3f9fb0"/></linearGradient><clipPath id="ag-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs>';
    h += '<circle cx="' + CX + '" cy="' + CY + '" r="84" fill="none" stroke="' + CYAN + '" stroke-opacity=".16"/>' + Object.keys(MID).map(function (f) {
      return '<g data-k="sh_' + f + '" fill="none" stroke-width="9"><path d="' + arc(f, 100) + '" stroke="' + TRK + '"/><path data-k="on_' + f + '"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="' + TRK + '" stroke="' + CYAN + '" stroke-opacity=".6" stroke-width="2.4"/><g clip-path="url(#ag-lit)"><path data-k="ship1"' + tr + ' stroke="' + W + '" stroke-width="2.4"/></g><g data-k="gear"></g></svg>';
  }

  function liveLayer() {
    var h = '<svg class="ag" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><clipPath id="ag-bc"><rect data-k="bst" x="' + BX + '" y="620" width="0" height="30"/></clipPath><clipPath id="ag-fc">' +
      FUELS.map(function (q) { return [0, 1, 2, 3].map(function (i) { return R(q[1], f1(FY - FH - i * FS), 57.2, FH, "#fff"); }).join(""); }).join("") + "</clipPath></defs>";
    // Flight lamps
    LAMPS.forEach(function (k, i) {
      var x = f1(181 + i * 55.1);
      h += '<g data-k="l_' + k + '" class="ag-l"><rect class="a" x="' + f1(x - 2.2) + '" y="131.8" width="55.4" height="32.4" rx="4"/><rect class="b" x="' + x + '" y="134" width="51" height="28" rx="3"/>' + T(f1(x + 25.5), 152.7, LAMP_TEXT[i], 13.2, "", "middle", i ? "" : "cpl").replace(' fill=""', "") + "</g>";
    });
    // Hull
    h += T(551, 186, "", 13, CYAN, "end", "note1") + T(551, 202, "", 13, CYAN, "end", "note2") + T(551, 361, "HULL", 13.5, CYAN, "end", "", ls(1.2)) +
      '<text x="552" y="389" text-anchor="end" font-size="31" fill="' + W + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="17" fill="' + CYAN + '">%</tspan></text>';
    // Landing: how far to the ground
    h += T(224, 186, "", 12.5, CYAN, "middle", "gndn") + '<g data-k="gbf">' + R(174, 192, 100, 30, "#0f2a31", ' rx="3" stroke="' + CYAN + '" stroke-opacity=".85" stroke-width="1.3"') + U(224, 214, 20, "gndt", U_.FT(), 13, "middle") + "</g>" +
      '<g data-k="gbn">' + '<rect data-k="gb1" x="174.7" y="192.7" width="98.6" height="34.6" rx="3" fill="none" stroke-width="1.5"/><rect data-k="gb2" x="178" y="196" width="92" height="28" rx="1"/><text x="224" text-anchor="middle" font-weight="700" fill="' + INK + '" data-k="gndbc"><tspan data-k="gndb"></tspan><tspan dx="4" font-size="15" data-k="gndu"></tspan></text></g>' + T(224, 247, "", 14.5, W, "middle", "gnds") +
      '<g data-k="gndg">' + P("M181 264V364", DIM, 1.4) + [0, 1, 2, 3, 4].map(function (i) { return P("M181 " + (264 + i * 25) + "h" + (i % 2 ? 5 : 9), CYAN, 1.6); }).join("") + T(193, 268.5, U_.mark(500), 12, CYAN) + T(193, 318.5, U_.mark(250), 12, CYAN) + T(193, 368.5, "0", 12, CYAN) +
      '<rect data-k="gndk" x="176" y="' + BAR + '" width="98" height="16"/>' + T(225, BAR + 12.6, "GROUND", 13, INK, "middle", "", ls(2.2) + ' font-weight="700"') + "</g>" +
      '<g data-k="arrow"><rect data-k="shaft" x="238.75" width="2.5" height="0" fill="' + W + '"/><path d="M233 364H247L240 374Z" fill="' + W + '"/></g>' +
      '<g data-k="mark" fill="none" stroke-width="3.8"><circle cx="240" cy="0" r="8.5"/><path d="M231.5 0H217M248.5 0H263M240 -8.500V-17"/></g>' + T(240, 292, "&gt; " + U_.mark(500) + " " + U_.FT(), 13, CYAN, "middle", "gndf");
    // Altitude
    h += T(600, 186, "ALT " + U_.FT(), 13.5, CYAN, "middle", "", ls(1.2)) + T(600, 208, "", 20, W, "middle", "altt") + R(575, AY1, 13, AY0 - AY1, TRK) + '<rect data-k="alt" x="575" width="13" y="' + AY0 + '" height="0"/>' +
      [[10, "10"], [100, "100"], [1e3, "1K"], [1e4, "10K"], [1e5, "100K"], [1e6, "1M"]].map(function (q, i) { return P("M591 " + altY(q[0]) + "h6", CYAN, 1.3) + T(601, f1(altY(q[0]) + (i === 5 ? 8 : i ? 4 : 1)), U_.mark(q[1]), 12, CYAN); }).join("") +
      [[15000, YEL], [10000, AMB], [5000, RED]].map(function (q) { return P("M567 " + altY(q[0]) + "h6", q[1], 2.4); }).join("") + '<g data-k="altm"><path d="M565 -5L573 0L565 5Z" fill="' + W + '"/>' + P("M573 0H589", W, 2.4) + "</g>";
    // Strip of readings; it makes way for the fuel rates while being refuelled
    h += '<g data-k="strip">' + T(178, 491, "V/S", 13, DIM) + U(208, 491, 17, "vst", U_.FTS(), 12) + T(338, 491, "AIR", 13, DIM) + U(368, 491, 17, "airt", "KG/M\u00B3", 12) + T(490, 491, "PEAK G", 13, DIM) + T(546, 491, "", 17, W, "", "gpt") + "</g>" +
      T(178, 491, "", 14.5, GRN, "", "fuelr") + T(624, 491, "", 14.5, GRN, "end", "qfuelr") + P("M170 501H630", DIM, 1, ' stroke-opacity=".7"') + '<path d="M322 499h3v4h-3zM474 499h3v4h-3z" fill="' + W + '"/>';
    // Speed, G-load
    h += '<path d="M172 511H290L304 522V533H172Z" fill="#285a66"/><path d="M294 511H304V519Z" fill="' + CYAN + '"/>' + R(172, 535, 132, 78, "#10242a") + T(182, 527, "SPEED", 14, W, "", "", ls(1.2)) +
      '<text x="180" y="589" font-size="47" font-weight="400" fill="' + W + '" data-k="spdc"><tspan data-k="spdt"></tspan><tspan dx="7" font-size="15" font-weight="600" fill="' + CYAN + '">' + U_.MPH() + '</tspan></text>' +
      R(342, GG1, 12, GG0 - GG1, TRK) + P("M358.5 " + gY(5) + "V" + gY(9), YEL, 3) + P("M358.5 " + gY(9) + "V" + GG1, RED, 3) + [0, 5, 10, 15].map(function (v) { return T(336, f1(gY(v) + (v === 15 ? 9 : v ? 4 : 0)), v, 12, DIM, "end"); }).join("") +
      '<rect data-k="gbar" x="342" width="12" y="' + GG0 + '" height="0"/><path data-k="gpk" d="M370 -4.500v9l-7 -4.500z" fill="' + W + '"/>' + T(348, 599, "G", 13, CYAN, "middle") + T(348, 615, "", 17, W, "middle", "gt");
    // Fuel: four blocks a tank
    FUELS.forEach(function (q) {
      h += [0, 1, 2, 3].map(function (i) { return R(q[1] + 0.6, f1(FY - FH - i * FS), 56, FH, TRK, ' stroke="' + DIM + '" stroke-opacity=".7"'); }).join("") + '<g clip-path="url(#ag-fc)"><rect data-k="' + q[0] + 'b" x="' + q[1] + '" width="57.2" y="' + FY + '" height="0"/></g>' + T(q[1] + 28.5, 599, q[2], 13, CYAN, "middle", "", ls(0.6)) +
        '<text x="' + (q[1] + 28.5) + '" y="615" text-anchor="middle" font-size="17" fill="' + W + '" data-k="' + q[0] + 'c"><tspan data-k="' + q[0] + 't"></tspan><tspan font-size="12" fill="' + CYAN + '">%</tspan></text>';
    });
    // Mode, boost
    return h + '<g data-k="mode" class="ag-m">' + R(546, 511, 82, 102, "#1a3c45", ' rx="3" stroke="' + CYAN + '" stroke-opacity=".6"') + T(587, 535, "MODE", 13, CYAN, "middle", "", ls(2)) + P("M560 592H614", CYAN, 3) + T(587, 575, "", 32, W, "middle", "modet", ls(1) + ' font-weight="700"') + "</g>" +
      T(178, 641, "BOOST", 14, CYAN, "", "bstn", ls(1.2)) + P("M240 626h-5v20h5M563 626h5v20h-5", W, 1.6) + R(BX, 630, BW, 12, TRK) + '<g clip-path="url(#ag-bc)"><rect data-k="bstf" x="' + BX + '" y="630" width="' + BW + '" height="12"/>' + R(BX, 630, 47, 12, RED) + "</g>" + T(624, 642, "", 17, W, "end", "bstt") + "</svg>";
  }

  function html() { return '<div class="ag-q" data-k="qfar"></div>' + shipLayer() + '<div class="ag-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var B = CK.binder(el), K = B.K, set = B.set, text = B.text, attr = B.attr, show = B.show, raf = 0, gnd = { state: "none" };
    var g = { alt: CK.glide(), agl: CK.glide(), g: CK.glide(), boost: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.alt)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      var y = num(g.alt.val) ? altY(g.alt.val) : AY0, gy = gY(g.g.val || 0);
      attr("alt", "y", y); attr("alt", "height", f1(AY0 - y)); attr("altm", "transform", "translate(0 " + y + ")");
      attr("gbar", "y", gy); attr("gbar", "height", f1(GG0 - gy));
      attr("bst", "width", f1(num(g.boost.val) ? BW * clamp(g.boost.val, 0, 100) / 100 : 0));
      if (gnd.state !== "none") {
        var m = gnd.state === "landed" ? GY0 : groundY(num(g.agl.val) ? g.agl.val : 0), len = f1(GY0 + 4 - m - 10);
        attr("mark", "transform", "translate(0 " + m + ")"); attr("shaft", "y", f1(m + 10)); attr("shaft", "height", Math.max(0, len));
        show("arrow", (gnd.state === "near" || gnd.state === "low") && len > 5);
      } else show("arrow", false);
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuel(k, name, p, r, trend) {
      var f = trend && num(p) && num(r) && r >= 0.5 ? trend(p, r) : "", low = num(p) && p < 20, y = fuelY(p); // f: being refuelled
      text(k + "r", f ? name + " " + f.toUpperCase() : "");
      attr(k + "b", "y", y); attr(k + "b", "height", f1(FY - y)); attr(k + "b", "fill", low ? RED : CYAN); text(k + "t", pct(p)); attr(k + "c", "fill", low ? RED : W);
      return !!f;
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {};
      gnd = CK.ground(s);
      CK.aim(g.alt, hasAlt ? s.altitude * G.FT : null, now); CK.aim(g.agl, gnd.ft, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now);
      // Boost
      text("bstt", num(b.reserves) ? pct(b.reserves) + "%" : "--"); attr("bstt", "fill", b.critical ? RED : W); attr("bstt", "class", b.critical ? "ag-blink" : ""); attr("bstn", "fill", b.engaged ? YEL : CYAN); attr("bstf", "fill", b.critical ? RED : CYAN);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull), note = d.note || (hull === null ? "No hull data" : "");
      SHAPES.forEach(function (k) { attr(k, "d", shape.d); });
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : "url(#ag-shp)");
      text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : W);
      note = note.toUpperCase().replace(/^(NO OUTLINE|OUTLINE FILE)\s/, "$1|").split("|"); text("note1", note[0]); text("note2", note[1] || "");
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(MID).forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(v || 0);
        show("sh_" + f, !d.hideShields && !(any && v === null)); attr("on_" + f, "d", arc(f, v || 0)); attr("on_" + f, "stroke", l === "bad" ? RED : l === "warn" ? YEL : CYAN);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return R(f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3.5), f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 6), 7, 12, INK, ' rx="1.5" stroke="' + (move ? YEL : W) + '" stroke-width="1"');
        }).join("") : "";
        K.gear.setAttribute("class", move ? "ag-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Landing
      var st = gnd.state, close = st === "near" || st === "low", land = st === "landed", c = land ? CYAN : st === "low" ? LOW : YEL;
      text("gndn", close ? "LANDING" : land ? "" : "ABOVE GROUND"); attr("gndn", "fill", close ? c : CYAN); attr("gndn", "font-size", close ? 15.5 : 12.5); attr("gndn", "letter-spacing", close ? 2 : 0.3); attr("gndn", "font-weight", close ? 700 : 600);
      show("gbf", !close && !land); show("gbn", close || land); attr("gb1", "stroke", c); attr("gb2", "fill", c);
      var ft = gnd.ft === null ? "---" : feet(gnd.ft / G.FT);
      text("gndt", ft); text("gndb", land ? "LANDED" : ft); text("gndu", land ? "" : U_.FT()); attr("gndbc", "font-size", land ? 21 : 28); attr("gndbc", "y", land ? 217.5 : 220);
      text("gnds", close ? rate(num(s.vsi) ? s.vsi : null, " ") + " " + U_.FTS() : ""); attr("gndg", "opacity", close || land ? 1 : 0.5); attr("gndk", "fill", close || land ? "#e4f1f3" : DIM);
      show("mark", st !== "none"); attr("mark", "stroke", st === "far" ? DIM : c); show("gndf", st === "far");
      // Speed, G-load, fuel, strip
      var v = num(s.speed) ? String(Math.round(Math.abs(U_.spd(s.speed)))) : "---"; text("spdt", v); attr("spdc", "font-size", v.length > 3 ? 38 : 47);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; attr("gbar", "fill", gz === "bad" ? RED : gz === "warn" ? YEL : CYAN); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--");
      show("gpk", num(gm.peak)); if (num(gm.peak)) attr("gpk", "transform", "translate(0 " + gY(gm.peak) + ")"); text("gpt", num(gm.peak) ? Math.abs(gm.peak).toFixed(1) : "--");
      var fill = FUELS.map(function (q) { return fuel(q[0], q[2], s[q[0]], r[q[0]], d.trend); }); show("strip", !fill[0] && !fill[1]);
      text("vst", hasAlt ? rate(s.vsi) : "---"); text("airt", hasAlt && num(s.density) ? s.density.toFixed(2) : "---");
      // Altitude: the bar takes the height-warning colours near the ground (zones in gauge.js)
      text("altt", feet(s.altitude)); attr("alt", "fill", ZONE[hasAlt ? G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude) : "hi"] || CYAN); show("altm", hasAlt);
      // Lamps
      var fl = s.ifcs || {}, m = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[m.mode];
      LAMPS.forEach(function (k, i) { var q = d.ind(fl[k]), dc = !i && q === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + k, "class", "ag-l " + (dc ? "warn" : q)); });
      text("modet", mm || "--"); attr("modet", "font-size", mm === "STLH" ? 28 : 32); attr("mode", "class", "ag-m" + (!mm ? " none" : m.spooled ? "" : " spool"));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, altY: altY, groundY: groundY, gY: gY, fuelY: fuelY, arc: arc, hullTop: hullTop };
});
