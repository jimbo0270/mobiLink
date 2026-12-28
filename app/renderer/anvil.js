/* Anvil Ship page: modern military cockpit (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "anvil" in
   config.json. The casing, metal frames and glass are one picture (img/anvil-panel.png, made by tools/make-anvil-panel.js);
   everything else is one SVG drawn here, built once and then updated (see cockpit.js).
   - GROUND, left of the ship: height above ground. Below 500 ft the box turns yellow with a big number, the descent rate and
     a ship coming down a 0-500 ft scale; below 50 ft it turns orange-red; "LANDED" once the game says so.
   - Shield arcs are blocks that go out from the ends as a face weakens. Boost and fuel are rows of blocks.
   Coordinates are panel pixels (the SVG's view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDAnvil = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var MINT = "#5fe8bf", WHITE = "#d5fff0", BLUE = "#7fb4dc", YEL = "#ecd94f", RED = "#ff7043", INK = "#0f1a14", OFF = "#183b31", OFFRED = "#4a2418";
  var ZONE = { hi: MINT, z1: YEL, z2: "#ffa531", z3: RED };
  function f1(v) { return Math.round(v * 10) / 10; }
  function commas(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ","); }

  // ---- Readings to text ----
  function feet(m) { // from metres: "47,391", "328K" from 100,000 ft, "---" without a sensible reading
    if (!num(m) || Math.abs(m * U_.k()) >= 1e7) return "---";
    var v = Math.round(m * U_.k());
    return Math.abs(v) < 100000 ? commas(v) : Math.round(v / 1000) + "K";
  }
  function pct(p) { return num(p) ? String(Math.round(clamp(p, 0, 100))) : "--"; }
  function rate(ms) { var v = num(ms) ? Math.round(Math.abs(ms * U_.k())) : null; return v === null ? "---" : (v < 1 ? "" : ms < 0 ? "\u25BC " : "\u25B2 ") + commas(v); }

  // ---- Scales ----
  var AY0 = 505, AY1 = 240, GY0 = 378, GY5 = 268, GX0 = 258, GX1 = 458, BX = 235, BW = 12.4, BN = 26, FN = 20;
  function altY(ft) { return f1(AY0 - clamp((Math.log(Math.max(ft, 10)) / Math.LN10 - 1) / 5, 0, 1) * (AY0 - AY1)); }
  function groundY(ft) { return f1(GY0 - clamp(ft, 0, 500) / 500 * (GY0 - GY5)); }
  function gX(g) { return f1(GX0 + (GX1 - GX0) * clamp(Math.abs(g), 0, G.G_MAX) / G.G_MAX); }
  // How many of n blocks are lit: any reading above zero lights at least one.
  function lit(p, n) { return num(p) && p > 0 ? Math.max(1, Math.round(clamp(p, 0, 100) / 100 * n)) : 0; }

  // ---- Shields: 13 blocks per face, lit from the middle outwards ----
  var CX = 378, CY = 290, SHIP = 0.41, SEG = 13, MID = { front: 0, right: 90, back: 180, left: 270 };
  function pt(r, a) { a *= Math.PI / 180; return f1(CX + r * Math.sin(a)) + " " + f1(CY - r * Math.cos(a)); }
  function block(mid, k) {
    var a0 = mid + (k - 6) * 5.4 - 2.1, a1 = a0 + 4.2;
    return "M" + pt(105, a0) + "A105 105 0 0 1 " + pt(105, a1) + "L" + pt(95, a1) + "A95 95 0 0 0 " + pt(95, a0) + "Z";
  }
  function shieldPaths(face, level) { // [lit, unlit]
    var on = "", off = "", n = num(level) && level > 0 ? Math.max(0.01, level / 100 * 6) : -1;
    for (var k = 0; k < SEG; k++) if (Math.abs(k - 6) <= n + 0.01) on += block(MID[face], k); else off += block(MID[face], k);
    return [on, off];
  }
  // Top edge of the lit part of the ship for a hull percentage.
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function P(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '"' + (more || "") + "/>"; }
  function brackets(x, y, w, h) { return P("M" + (x + 5) + " " + y + "H" + x + "V" + (y + h) + "H" + (x + 5) + "M" + (x + w - 5) + " " + y + "H" + (x + w) + "V" + (y + h) + "H" + (x + w - 5), BLUE, 1.3, ' opacity=".75"'); }
  function boostBlock(i) { var x = f1(BX + i * BW); return "M" + (x + 5) + " 131H" + f1(x + 5 + BW - 3) + "L" + f1(x + BW - 3) + " 149H" + x + "Z"; }
  function fuelBlock(i, y) { var w = (GX1 - GX0) / FN, x = f1(GX0 + i * w); return "M" + (x + 3.5) + " " + (y + 2) + "H" + f1(x + w - 1.5) + "V" + (y + 12) + "L" + f1(x + w - 5) + " " + (y + 16) + "H" + x + "V" + (y + 6) + "Z"; }
  function join(a, b, fn) { for (var s = "", i = a; i < b; i++) s += fn(i); return s; }

  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];

  function html() {
    var h = '<svg class="av" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><linearGradient id="av-ship" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fe8bf"/><stop offset="1" stop-color="#2fa888"/></linearGradient>' +
      '<clipPath id="av-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath><pattern id="av-scan" width="4" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#000" stroke-opacity=".18"/></pattern></defs>';
    // Boost
    h += T(153, 145.5, "BOOST", 15.5, MINT, "", "bstn", ' letter-spacing="1"') + brackets(226, 125, 344, 30) + '<path fill="' + OFFRED + '" d="' + join(0, 4, boostBlock) + '"/><path fill="' + OFF + '" d="' + join(4, BN, boostBlock) + '"/><path data-k="bst0" fill="' + RED + '"/><path data-k="bst1" fill="' + MINT + '"/>' +
      T(647, 146, "", 21, WHITE, "end", "bstt");
    // Ship: ring, shields, outline
    h += '<g data-k="qfar"></g><g fill="none" stroke="' + MINT + '"><circle cx="378" cy="290" r="83" stroke-opacity=".28"/><circle cx="378" cy="290" r="42" stroke-opacity=".14"/><path d="M295 290H318M438 290H461M378 356V373" stroke-opacity=".4"/><path stroke-opacity=".45" d="' +
      join(0, 72, function (i) { return "M" + pt(83, i * 5) + "L" + pt(i % 6 ? 89 : 86, i * 5); }) + '"/></g>' +
      Object.keys(MID).map(function (f) { return '<path data-k="off_' + f + '" fill="#2b3a30"/><path data-k="glow_' + f + '" class="av-glow"/><path data-k="on_' + f + '"/>'; }).join("") +
      '<g transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"><path data-k="ship0" fill="#24382f" stroke="' + MINT + '" stroke-opacity=".55" stroke-width="2.4"/></g>' +
      '<g clip-path="url(#av-lit)"><g transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"><path data-k="ship1" fill="url(#av-ship)" stroke="' + WHITE + '" stroke-width="2.6"/></g></g><g data-k="gear"></g><g data-k="qnear"></g>' +
      T(537, 366, "HULL", 14, BLUE, "end", "", ' letter-spacing="1"') + '<text x="537" y="394" text-anchor="end" font-size="31" fill="' + WHITE + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="17">%</tspan></text>' +
      T(537, 196, "", 10.5, BLUE, "end", "note1") + T(537, 209, "", 10.5, BLUE, "end", "note2");
    // Height above ground
    h += T(194, 199, "GROUND", 14.5, MINT, "middle", "gndn", ' letter-spacing=".8"') + '<path data-k="gndb" d=""/>' + T(194, 228.5, "", 20, WHITE, "middle", "gndt") + T(194, 251, U_.FT(), 11, BLUE, "middle", "gnds") +
      '<g data-k="gndg">' + P("M180 268V378" + join(0, 11, function (i) { return "M180 " + groundY(i * 50) + "h" + (i % 2 ? 5 : 9); }), BLUE, 1.3) +
      [100, 300, 500].map(function (v) { return T(176, groundY(v) + 4, U_.mark(v), 10.5, BLUE, "end"); }).join("") + '<path data-k="gndl" fill="none" stroke-width="2" d="M156 378H238' + join(0, 10, function (i) { return "M" + (162 + i * 8) + " 380l-6 8"; }) + '"/></g>' +
      '<g data-k="gndf"><path d="M214 268l9 11h-18z" fill="' + MINT + '"/>' + T(214, 295, "&gt;" + U_.mark(500), 11, MINT, "middle") + "</g>" +
      '<g data-k="gndm"><rect data-k="gndr" x="194" width="40" y="378" height="0" opacity=".55"/><path data-k="gndp" d="M24 0L30 6H46V9H36V13H40V16H30V13H33V9H15V13H18V16H8V13H12V9H2V6H18Z" fill="' + WHITE + '"/></g>';
    // G-load, fuel, speed
    h += T(155, 446, "G-LOAD", 14.5, MINT, "", "", ' letter-spacing=".6"') + brackets(GX0 - 7, 430, GX1 - GX0 + 14, 20) + '<path d="M258 436H458V445H258Z" fill="' + OFF + '"/>' + P("M" + gX(5) + " 447.5H" + gX(9), YEL, 2) + P("M" + gX(9) + " 447.5H458", RED, 2) +
      '<rect data-k="gbar" x="258" y="436" height="9" width="0" fill="' + MINT + '"/>' + P(join(0, 16, function (i) { return "M" + gX(i) + " " + (i % 5 ? 433.5 : 431) + "V436"; }), BLUE, 1) + [0, 5, 10, 15].map(function (v) { return T(gX(v), 463, v, 10.5, BLUE, "middle"); }).join("") +
      '<path data-k="gpk" d="M-5 424h10l-5 7z" fill="' + YEL + '"/>' + T(538, 444, "", 19, WHITE, "end", "gt") + T(538, 460, "", 10.5, BLUE, "end", "gpt") + P("M155 470.5H537M155 537.5H537", MINT, 1, ' stroke-opacity=".22"');
    [["fuel", 480, "HYDRO"], ["qfuel", 508, "QUANTUM"]].forEach(function (q) {
      var k = q[0], y = q[1], fb = function (i) { return fuelBlock(i, y); };
      h += T(155, y + 14, q[2], 14.5, MINT, "", k + "n", ' letter-spacing=".6"') + T(155, y + 19, "", 10, YEL, "", k + "r") + brackets(GX0 - 7, y - 2, GX1 - GX0 + 14, 22) +
        '<path fill="' + OFFRED + '" d="' + join(0, 4, fb) + '"/><path fill="' + OFF + '" d="' + join(4, FN, fb) + '"/><path data-k="' + k + 'b" fill="' + MINT + '"/>' + P("M298 " + (y + 17.5) + "V" + (y + 21), RED, 2) +
        '<text x="538" y="' + (y + 15.5) + '" text-anchor="end" font-size="19" fill="' + WHITE + '" data-k="' + k + 'c"><tspan data-k="' + k + 't"></tspan><tspan font-size="12">%</tspan></text>';
    });
    h += T(155, 563, "SPEED", 14.5, MINT, "", "", ' letter-spacing=".6"') + T(538, 565, U_.MPH(), 14, BLUE, "end") + T(502, 567, "", 31, WHITE, "end", "spdt");
    // Altitude
    h += T(612, 195, "ALT " + U_.FT(), 13.5, MINT, "middle", "", ' letter-spacing=".8"') + '<path data-k="altb" d="M571 201H653V223H571Z" fill="' + MINT + '"/>' + T(612, 218, "", 16.5, INK, "middle", "altt") +
      P("M588 235H584V510H588M612 235H616V510H612", BLUE, 1.2, ' opacity=".7"') + '<rect x="592" y="240" width="16" height="265" fill="' + OFF + '"/><rect data-k="alt" x="592" width="16" y="505" height="0"/>' +
      P(join(1, 6, function (e) { return join(1, 10, function (m) { return "M616 " + altY(m * Math.pow(10, e)) + "h" + (m === 1 ? 7 : 3); }); }) + "M616 240h7", BLUE, 1.1) +
      [[10, "10"], [100, "100"], [1e3, "1K"], [1e4, "10K"], [1e5, "100K"], [1e6, "1M"]].map(function (q) { return T(626, altY(q[0]) + 4, U_.mark(q[1]), 10.5, BLUE); }).join("") +
      [[15000, YEL], [10000, "#ffa531"], [5000, RED]].map(function (q) { return P("M586 " + altY(q[0]) + "h6", q[1], 2.4); }).join("") +
      '<g data-k="altm"><path d="M577 -6L587 0L577 6Z" fill="' + WHITE + '"/><path d="M587 0H608" stroke="' + WHITE + '" stroke-width="2.2"/></g>' +
      T(571, 536, "V/S", 11.5, BLUE) + T(653, 536, "", 14.5, WHITE, "end", "vst") + T(571, 559, "AIR", 11.5, BLUE) + T(653, 559, "", 14.5, WHITE, "end", "airt");
    // Flight lamps
    LAMPS.forEach(function (k, i) {
      var x = 153 + (i % 4) * 97, y = 600 + (i >> 2) * 30;
      h += '<g data-k="l_' + k + '" class="av-l"><path d="M' + x + " " + y + "h89v26h-89z" + '"/>' + T(x + 44.5, y + 18.5, LAMP_TEXT[i], 14.5, "", "middle", i ? "" : "cpl", ' letter-spacing=".5"').replace(' fill=""', "") + "</g>";
    });
    h += '<g data-k="mode" class="av-m"><path d="M541 600H647V656H541Z"/>' + T(594, 617, "MODE", 11.5, INK, "middle", "", ' letter-spacing="1.5"') + T(594, 645, "", 26, INK, "middle", "modet", ' letter-spacing="1"') + "</g>";
    // Scan lines over the glass
    return h + '<path fill="url(#av-scan)" pointer-events="none" d="M143 121H657V159H143ZM145 178H547V402H145ZM145 423H547V575H145ZM569 178H655V575H569ZM144 595H656V661H144Z"/></svg>';
  }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var B = CK.binder(el), K = B.K, set = B.set, text = B.text, attr = B.attr, show = B.show, raf = 0, gnd = { state: "none" };
    var g = { alt: CK.glide(), agl: CK.glide(), g: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.alt)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      var y = num(g.alt.val) ? altY(g.alt.val) : AY0;
      attr("alt", "y", y); attr("alt", "height", f1(AY0 - y)); attr("altm", "transform", "translate(0 " + y + ")");
      attr("gbar", "width", f1(gX(g.g.val || 0) - GX0));
      if (gnd.state === "near" || gnd.state === "low" || gnd.state === "landed") {
        var gy = gnd.state === "landed" ? GY0 : groundY(num(g.agl.val) ? g.agl.val : 0);
        attr("gndr", "y", gy); attr("gndr", "height", f1(GY0 - gy)); attr("gndp", "transform", "translate(190 " + f1(gy - 16) + ")");
      }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuel(k, p, r, trend) {
      var f = trend && num(p) && num(r) && r >= 0.5 ? trend(p, r) : "", low = num(p) && p < 20, y = k === "fuel" ? 480 : 508; // f: being refuelled
      attr(k + "n", "font-size", f ? 11 : 14.5); attr(k + "n", "y", y + (f ? 7 : 14)); text(k + "r", f.toUpperCase ? f.toUpperCase() : "");
      set("fb" + k, lit(p, FN), function (n) { K[k + "b"].setAttribute("d", join(0, n, function (i) { return fuelBlock(i, y); })); });
      attr(k + "b", "fill", low ? RED : MINT); text(k + "t", pct(p)); attr(k + "c", "fill", low ? RED : WHITE);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {};
      gnd = CK.ground(s);
      CK.aim(g.alt, hasAlt ? s.altitude * G.FT : null, now); CK.aim(g.agl, gnd.ft, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now);
      // Boost
      set("bst", lit(b.reserves, BN), function (n) { K.bst0.setAttribute("d", join(0, Math.min(4, n), boostBlock)); K.bst1.setAttribute("d", join(4, n, boostBlock)); });
      text("bstt", num(b.reserves) ? pct(b.reserves) + "%" : "--"); attr("bstt", "fill", b.critical ? RED : WHITE); attr("bstt", "class", b.critical ? "av-blink" : ""); attr("bstn", "fill", b.engaged ? YEL : MINT);
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull), note = d.note || (hull === null ? "No hull data" : "");
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d); attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull));
      attr("ship1", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : "url(#av-ship)"); text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? RED : lv === "warn" ? YEL : WHITE);
      note = note.toUpperCase().replace(/^(NO OUTLINE|OUTLINE FILE)\s/, "$1|").split("|"); text("note1", note[0]); text("note2", note[1] || "");
      // Shields
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(MID).forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, on = !d.hideShields && !(any && v === null);
        set("s:" + f, on ? v || 0 : -1, function (n) {
          var p = n < 0 ? ["", ""] : shieldPaths(f, n), l = G.level(n), c = l === "bad" ? RED : l === "warn" ? YEL : MINT;
          K["on_" + f].setAttribute("d", p[0]); K["glow_" + f].setAttribute("d", p[0]); K["off_" + f].setAttribute("d", p[1]); K["on_" + f].setAttribute("fill", c); K["glow_" + f].setAttribute("stroke", c);
        });
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return '<rect x="' + f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 4) + '" y="' + f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 6) + '" width="8" height="12" rx="1.5" fill="' + INK + '" stroke="' + (move ? YEL : WHITE) + '" stroke-width="1.4"/>';
        }).join("") : "";
        K.gear.setAttribute("class", move ? "av-blink" : "");
      });
      set("qt", !!d.traveling, function (on) {
        ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w).replace("<svg ", '<svg x="273" y="185" width="210" height="210" ') : ""; });
      });
      // Ground
      var st = gnd.state, close = st === "near" || st === "low", c = st === "low" ? RED : close ? YEL : MINT, sink = num(s.vsi) ? s.vsi : null;
      attr("gndn", "fill", close ? YEL : MINT); attr("gndb", "d", close ? "M150 206H238V244H150Z" : "M150 206H238V236H150Z"); attr("gndb", "fill", close ? c : "#1b3a30"); attr("gndb", "stroke", close ? "none" : MINT); attr("gndb", "stroke-width", 1.5);
      text("gndt", st === "landed" ? "LANDED" : gnd.ft === null ? "---" : feet(gnd.ft / G.FT)); attr("gndt", "font-size", close ? 32 : st === "landed" ? 17 : 20); attr("gndt", "y", close ? 237 : st === "landed" ? 227 : 228.5); attr("gndt", "fill", close ? INK : WHITE);
      text("gnds", close ? rate(sink) + " " + U_.FTS() : st === "landed" && gnd.ft !== null ? feet(gnd.ft / G.FT) + " " + U_.FT() : st === "landed" ? "" : U_.FT()); attr("gnds", "fill", close ? WHITE : BLUE); attr("gnds", "font-size", close ? 12.5 : 11); attr("gnds", "y", close ? 258 : 251);
      attr("gndg", "opacity", close || st === "landed" ? 1 : 0.5); attr("gndl", "stroke", close ? YEL : MINT); attr("gndr", "fill", c);
      show("gndf", st === "far"); show("gndm", close || st === "landed");
      // G-load, fuel, speed
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; attr("gbar", "fill", gz === "bad" ? RED : gz === "warn" ? YEL : MINT); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) + "G" : "--");
      show("gpk", num(gm.peak)); if (num(gm.peak)) attr("gpk", "transform", "translate(" + gX(gm.peak) + " 0)"); text("gpt", num(gm.peak) ? "PEAK " + Math.abs(gm.peak).toFixed(1) : "");
      fuel("fuel", s.fuel, r.fuel, d.trend); fuel("qfuel", s.qfuel, r.qfuel, d.trend);
      text("spdt", num(s.speed) ? commas(Math.abs(U_.spd(s.speed))) : "---");
      // Altitude: the bar takes the height-warning colours near the ground (zones in gauge.js)
      var z = ZONE[hasAlt ? G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude) : "hi"] || MINT;
      text("altt", feet(s.altitude)); attr("altb", "fill", hasAlt ? z : "#57705f"); attr("alt", "fill", z); show("altm", hasAlt);
      text("vst", hasAlt ? rate(s.vsi).replace(" ", Math.abs(s.vsi * U_.k()) >= 999.5 ? "" : " ") : "---"); attr("vst", "font-size", hasAlt && Math.abs(s.vsi * U_.k()) >= 999.5 ? 13.5 : 14.5); attr("vst", "fill", hasAlt && num(s.vsi) && s.vsi < -0.15 ? YEL : WHITE); text("airt", hasAlt && num(s.density) ? s.density.toFixed(2) : "---");
      // Lamps
      var fl = s.ifcs || {}, m = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[m.mode];
      LAMPS.forEach(function (k, i) { var q = d.ind(fl[k]), dc = !i && q === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + k, "class", "av-l " + (dc ? "warn" : q)); });
      text("modet", mm || "--"); attr("mode", "class", "av-m" + (!mm ? " none" : m.spooled ? "" : " spool"));
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, altY: altY, groundY: groundY, gX: gX, lit: lit, shieldPaths: shieldPaths, hullTop: hullTop };
});
