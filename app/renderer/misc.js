/* MISC Ship page (user 2026-12-24, from the mockup). Shown for themes with "cockpit": "misc" in config.json. The housing and
   screen are one picture (img/misc-panel.png, made by tools/make-misc-panel.js); the readings on top are built once and then
   updated (see cockpit.js).
   - MISC builds commercial, Japanese-inspired ships: a clean display with only useful readings (user). Boost shows while it
     is in use or refilling, altitude only near a planet. The flight indicators are a small quiet grid at the foot (user).
   - Below 5,000 ft above ground (user) the landing display takes over the upper half, and the ship moves aside, whatever the
     gear is doing: a bright ring comes down on to a tilted disc, the ground, as on the Mirai page (user: MISC is Mirai's
     parent company). Turquoise, then amber below 500 ft and red below 50 ft.
   Coordinates are panel pixels (the SVGs' view box starts at the safe area, x 25, y 5); keep in step with the panel tool. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"));
  else root.MFDMisc = factory(root.MFDGauge, root.MFDCockpit);
})(typeof self !== "undefined" ? self : this, function (G, CK) {
  "use strict";
  var num = CK.num, clamp = CK.clamp, U_ = G.U; // U_: units on screen (units.js)
  var CR = "#f4dc9c", W = "#fffaf0", TQ = "#45e6d6", AM = "#ffb43c", YE = "#f6e65c", R = "#ff5560", DM = "#9b8c68", TR = "#2c2620", INK = "#0d0f10", GRN = "#6fe0a0";
  var ZONE = { hi: W, z1: YE, z2: AM, z3: R };
  var JP = "'Yu Gothic UI','Yu Gothic',Meiryo,sans-serif"; // Japanese faces that come with Windows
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
  function heading(h) { if (!num(h)) return ["---", ""]; h = (Math.round(h) % 360 + 360) % 360; return [h + "\u00B0", ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]]; }
  function gearText(g) { return g === "deployed" ? ["GEAR DOWN", TQ] : g === "retracted" ? ["GEAR UP", AM] : g === "deploying" || g === "retracting" ? ["GEAR MOVING", AM] : ["", TQ]; }
  // The landing display comes up below 5,000 ft and stays until well above it, so the page doesn't jump about at that height.
  var ENTER = 5000, LEAVE = 5400;
  function landing(gnd, was) { return gnd.state === "landed" || (gnd.state !== "none" && gnd.ft < (was ? LEAVE : ENTER)); }

  // ---- Scales ----
  var LX = 438, GY5 = 146, GYM = 226, GY0 = 338, BW = 214, XL = 162, XR = 424;
  function groundY(ft) { return f1(ft <= 500 ? GY0 - Math.max(0, ft) / 500 * (GY0 - GYM) : GYM - (Math.min(ft, ENTER) - 500) / (ENTER - 500) * (GYM - GY5)); } // the last 500 ft take the larger part
  function ell(y, rx, more) { return '<ellipse cx="' + LX + '" cy="' + y + '" rx="' + rx + '" ry="' + f1(rx * 0.283) + '"' + more + "/>"; }
  function gX(g) { return f1(XL + BW * clamp(Math.abs(g), 0, G.G_MAX) / G.G_MAX); }

  // ---- Ship and shields: a thin arc per face, lit from the middle outwards ----
  var CX = 400, CY = 256, RAD = 94, SHIP = 0.38, SMALL = 0.68, FACES = { front: 0, right: 90, back: 180, left: 270 };
  var sx = f1(RAD * Math.sin(37 * Math.PI / 180)), sy = f1(CY - RAD * Math.cos(37 * Math.PI / 180));
  var FACE = "M" + f1(CX - sx) + " " + sy + "A" + RAD + " " + RAD + " 0 0 1 " + f1(CX + sx) + " " + sy;
  function dash(v) { v = clamp(v, 0, 100); return [v + " 200", String((v - 100) / 2)]; } // stroke-dasharray and -offset, of a path 100 long
  function hullTop(box, hull) { return f1(CY + (box.y - 200) * SHIP + box.h * SHIP * (1 - clamp(num(hull) ? hull : 0, 0, 100) / 100)); }

  // ---- Markup ----
  function T(x, y, s, z, c, a, k, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + c + '"' + (a ? ' text-anchor="' + a + '"' : "") + (k ? ' data-k="' + k + '"' : "") + (more || "") + ">" + s + "</text>";
  }
  function B(x, y, w, h, r, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"' + (more || "") + "/>"; }
  function ls(v) { return ' letter-spacing="' + v + '"'; }
  // A label, with the same word small in Japanese beside it (decoration)
  function L(x, y, s, jp, a) { return T(x, y, s + (jp ? '<tspan dx="7" font-size="11.5" font-weight="500" fill="' + DM + '" font-family="' + JP + '">' + jp + "</tspan>" : ""), 15, CR, a, "", ls(0.8)); }
  // A reading with its unit after it
  function U(x, y, z, k, unit, uz, a, c) { return '<text x="' + x + '" y="' + y + '" font-size="' + z + '" fill="' + (c || W) + '"' + (a ? ' text-anchor="' + a + '"' : "") + ' data-k="' + k + 'c"><tspan data-k="' + k + '"></tspan><tspan dx="4" font-size="' + uz + '" fill="' + CR + '"' + (unit ? "" : ' data-k="' + k + 'u"') + ">" + unit + "</tspan></text>"; }

  var FUELS = [["fuel", 428, "HYDROGEN", "\u71C3\u6599"], ["qfuel", 474, "QUANTUM", ""]];

  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];
  function box(x, y, w, h, s, z, k) { return '<rect x="' + (x + 0.5) + '" y="' + (y + 0.5) + '" width="' + (w - 1) + '" height="' + (h - 1) + '" rx="4"/>' + T(x + w / 2, f1(y + h / 2 + z * 0.34), s, z, "", "middle", k, ls(0.8)).replace(' fill=""', ""); }

  function shipLayer() {
    var tr = ' transform="translate(' + f1(CX - 200 * SHIP) + " " + f1(CY - 200 * SHIP) + ") scale(" + SHIP + ')"';
    var h = '<svg class="mi" viewBox="25 5 750 745" aria-hidden="true"><defs><linearGradient id="mi-shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9b8"/><stop offset="1" stop-color="#a58a4c"/></linearGradient><clipPath id="mi-lit"><rect data-k="cut" x="0" y="800" width="800" height="400"/></clipPath></defs><g data-k="craft">';
    h += Object.keys(FACES).map(function (f) {
      return '<g data-k="sh_' + f + '" fill="none" transform="rotate(' + FACES[f] + " " + CX + " " + CY + ')"><path d="' + FACE + '" stroke="' + TR + '"/><path data-k="on_' + f + '" d="' + FACE + '" pathLength="100"/></g>';
    }).join("");
    return h + '<path data-k="ship0"' + tr + ' fill="' + TR + '" stroke="' + DM + '" stroke-width="2"/><g clip-path="url(#mi-lit)"><path data-k="ship1"' + tr + '/></g><g data-k="gear"></g></g></svg>';
  }

  function liveLayer() {
    var i, h = '<svg class="mi" viewBox="25 5 750 745" role="img" aria-label="Ship status"><defs><clipPath id="mi-seg"><path d="';
    var c = (BW - 27) / 10; for (i = 0; i < 10; i++) h += "M" + f1(XR + i * (c + 3)) + " 0h" + f1(c) + "v9h-" + f1(c) + "z";
    h += '"/></clipPath></defs>';
    // Hull (moves aside with the ship), and why something is missing
    h += '<g data-k="hullg">' + L(396, 378, "HULL", "", "end") + '<text x="404" y="378.500" font-size="22" fill="' + W + '" data-k="hullc"><tspan data-k="hullt"></tspan><tspan font-size="14" fill="' + CR + '" dx="2">%</tspan></text></g>';
    // Everything the landing display replaces
    h += '<g data-k="cruise">' + T(XL, 365, "", 12, DM, "", "note1") + T(XL, 379, "", 12, DM, "", "note2") +
      '<g data-k="far">' + L(XL, 146, "ABOVE GROUND") + U(XL, 172, 26, "aglt", U_.FT(), 15) + '</g><g data-k="altg">' + L(638, 146, "ALTITUDE", "", "end") + U(638, 172, 26, "altt", U_.FT(), 15, "end") + '<g data-k="vsg">' + U(638, 195, 16, "vst", U_.FTS(), 13, "end") + "</g></g>" +
      '<g data-k="hdg">' + L(638, 354, "HEADING", "", "end") + U(638, 378.5, 22, "hdt", "", 15, "end") + "</g></g>";
    // Landing
    h += '<g data-k="land"><rect data-k="lchip" x="162" y="136" width="150" height="28" rx="4"/>' + T(238, 157, "", 20, INK, "middle", "lname", ls(2) + ' font-weight="700"') + '<text x="157" y="253" font-size="92" font-weight="700" data-k="lnc"><tspan data-k="ln"></tspan><tspan dx="7" font-size="24" font-weight="600" fill="' + CR + '">' + U_.FT() + '</tspan></text>' +
      T(XL, 298, "", 27, W, "", "sink") + T(XL, 331, "", 17, TQ, "", "gears", ls(1));
    h += '<g fill="none" stroke="' + CR + '">' + ell(GY0, 112, ' stroke-opacity=".4" stroke-dasharray="3 9"') + ell(GY0, 98, ' fill="' + TR + '" fill-opacity=".7" stroke-width="2"') + ell(GY0, 70, ' stroke-opacity=".35"') + '<path d="M' + (LX - 98) + " " + GY0 + "h44M" + (LX + 54) + " " + GY0 + "h44M" + LX + " " + (GY0 - 28) + "v12M" + LX + " " + (GY0 + 16) + 'v12" stroke-opacity=".5"/></g>';
    [5000, 2500, 500, 250].forEach(function (v) { var y = groundY(v); h += ell(y, 38, ' fill="none" stroke="' + CR + '" stroke-opacity=".38" stroke-width="1.2"') + '<path d="M' + (LX - 58) + " " + y + 'h14" stroke="' + DM + '" stroke-width="1.5"/>' + T(LX - 63, f1(y + 5), commas(U_.mark(v)), 15, v === 500 ? W : CR, "end"); });
    h += '<g data-k="lc"><rect data-k="beam" x="' + (LX - 38) + '" y="' + GY0 + '" width="76" height="0" fill="currentColor" opacity=".17"/>' + ell(GY0, 38, ' fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2"') +
      '<g data-k="mark" transform="translate(0 0)">' + ell(0, 38, ' fill="none" stroke="currentColor" stroke-width="12" opacity=".28"') + ell(0, 38, ' fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="4.5"') + ell(0, 38, ' fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"') + "</g></g>" +
      T(LX, 387, "GROUND", 18, CR, "middle", "", ls(4) + ' font-weight="700"') + "</g>";
    // Speed
    h += L(XL, 428, "SPEED", "\u901F\u5EA6") + '<text x="158" y="495" font-size="76" fill="' + TQ + '"><tspan data-k="spd"></tspan><tspan dx="8" font-size="20" fill="' + CR + '">' + U_.MPH() + '</tspan></text>';
    // Fuel: ten blocks a tank; the fill rate takes the place of the Japanese while being refuelled
    FUELS.forEach(function (q) {
      h += '<g data-k="' + q[0] + 'g">' + L(XR, q[1], q[2], q[3]).replace('<tspan ', '<tspan data-k="' + q[0] + 'j" ') + '<text x="638" y="' + (q[1] + 0.5) + '" text-anchor="end" font-size="21" fill="' + W + '" data-k="' + q[0] + 'c"><tspan data-k="' + q[0] + 't"></tspan><tspan font-size="14" fill="' + CR + '" dx="1.500">%</tspan></text>' +
        '<g transform="translate(0 ' + (q[1] + 10) + ')"><g clip-path="url(#mi-seg)">' + B(XR, 0, BW, 9, 0, TR) + '<rect data-k="' + q[0] + 'b" x="' + XR + '" y="0" width="0" height="9"/></g></g>' + T(592, q[1], "", 13, GRN, "end", q[0] + "r") + "</g>";
    });
    // G-load, and boost while it is in use or refilling
    h += L(XL, 534, "G-LOAD") + U(XL + BW, 534.5, 21, "gt", "G", 15, "end") + B(XL, 543, BW, 4, 2, TR) + '<rect data-k="gbar" x="162" y="543" width="0" height="4" rx="2"/><path d="M' + gX(5) + " 551.500H" + (gX(9) - 2) + '" stroke="' + AM + '" stroke-width="1.600"/><path d="M' + (gX(9) + 1) + ' 551.500H376" stroke="' + R + '" stroke-width="1.600"/><path data-k="pk" d="M0 539V551" stroke="' + W + '" stroke-width="1.800"/>';
    return h + '<g data-k="bsg">' + L(XR, 534, "BOOST") + T(638, 534.5, "", 21, W, "end", "bstt") + B(XR, 543, BW, 4, 2, TR) + '<rect data-k="bst" x="' + XR + '" y="543" width="0" height="4" rx="2"/></g>' +
      LAMPS.map(function (k, n) { return '<g data-k="l_' + k + '" class="mi-l">' + box(XL + (n % 4) * 97, 565 + (n >> 2) * 25, 91, 20, LAMP_TEXT[n], 14, n ? "" : "cpl") + "</g>"; }).join("") + '<g data-k="mm" class="mi-l">' + box(550, 565, 88, 45, "", 21, "mode") + "</g></svg>";
  }

  function html() { return '<div class="mi-q" data-k="qfar"></div>' + shipLayer() + '<div class="mi-q" data-k="qnear"></div>' + liveLayer(); }

  // d = {ship, shape, note, rates, ind(flag), trend(pct, rate), qt(layer), traveling, hideShields} (see mfd.js)
  function create(el) {
    var Q = CK.binder(el), K = Q.K, set = Q.set, text = Q.text, attr = Q.attr, show = Q.show, raf = 0, gnd = { state: "none" }, close = false;
    var g = { agl: CK.glide(), g: CK.glide(), boost: CK.glide(), fuel: CK.glide(), qfuel: CK.glide() };

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.gbar)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (CK.step(g[k], now)) busy = true;
      attr("gbar", "width", f1(gX(g.g.val || 0) - XL));
      attr("bst", "width", f1(BW * clamp(g.boost.val || 0, 0, 100) / 100));
      FUELS.forEach(function (q) { attr(q[0] + "b", "width", f1(BW * clamp(g[q[0]].val || 0, 0, 100) / 100)); });
      if (close) {
        var y = groundY(gnd.state === "landed" || !num(g.agl.val) ? 0 : g.agl.val);
        attr("mark", "transform", "translate(0 " + y + ")"); attr("beam", "y", y); attr("beam", "height", f1(GY0 - y));
      }
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuel(k, p, r, trend) {
      var f = trend && num(p) && num(r) && r >= 0.5 ? trend(p, r) : "", low = num(p) && p < 20; // f: being refuelled
      text(k + "r", f.toUpperCase()); if (K[k + "j"]) show(k + "j", !f); text(k + "t", pct(p)); attr(k + "c", "fill", low ? R : W); attr(k + "b", "fill", low ? R : TQ);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {}, r = d.rates || {};
      gnd = CK.ground(s); close = landing(gnd, close);
      CK.aim(g.agl, gnd.ft, now); CK.aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); CK.aim(g.boost, num(b.reserves) ? b.reserves : null, now); CK.aim(g.fuel, s.fuel, now); CK.aim(g.qfuel, s.qfuel, now);
      // Layout: the landing display takes the upper half, and the ship moves aside, smaller
      show("cruise", !close); show("land", close); show("gear", !close);
      attr("craft", "transform", close ? "translate(570 218) scale(" + SMALL + ") translate(-400 -256)" : ""); attr("craft", "stroke-width", close ? 7.4 : 5); attr("hullg", "transform", close ? "translate(170 -70)" : "");
      // Ship and hull
      var shape = d.shape || G.FALLBACK, hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "ok" : G.level(hull), note = d.note || (hull === null ? "No hull data" : "");
      attr("ship0", "d", shape.d); attr("ship1", "d", shape.d);
      attr("cut", "y", hull === null ? 800 : hullTop(shape.box, hull)); attr("ship1", "fill", lv === "bad" ? R : lv === "warn" ? AM : "url(#mi-shp)");
      text("hullt", pct(hull)); attr("hullc", "fill", lv === "bad" ? R : lv === "warn" ? AM : W);
      note = note.toUpperCase().replace(/^(NO OUTLINE|OUTLINE FILE)\s/, "$1|").split("|"); text("note1", note[1] ? note[0] : ""); text("note2", note[1] || note[0]);
      // Shields: a face the ship doesn't have draws nothing
      var sh = s.shields, any = G.hasFace(sh);
      Object.keys(FACES).forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, l = G.level(v || 0), q = dash(v || 0);
        show("sh_" + f, !d.hideShields && !(any && v === null)); show("on_" + f, !!v); attr("on_" + f, "stroke-dasharray", q[0]); attr("on_" + f, "stroke-dashoffset", q[1]); attr("on_" + f, "stroke", l === "bad" ? R : l === "warn" ? AM : TQ);
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var move = s.gear === "deploying" || s.gear === "retracting", x = shape.box;
        K.gear.innerHTML = s.gear === "deployed" || move ? [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].map(function (p) {
          return B(f1(CX + (x.x + x.w * p[0] - 200) * SHIP - 3), f1(CY + (x.y + x.h * p[1] - 200) * SHIP - 5), 6, 10, 2, move ? AM : INK);
        }).join("") : "";
        K.gear.setAttribute("class", move ? "mi-blink" : "");
      });
      set("qt", !!d.traveling, function (on) { ["far", "near"].forEach(function (w) { K["q" + w].innerHTML = on ? d.qt(w) : ""; }); });
      // Flight indicators and master mode
      var fl = s.ifcs || {}, ms = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[ms.mode];
      LAMPS.forEach(function (k, i) { var q = d.ind(fl[k]), dc = !i && q === "off"; if (!i) text("cpl", dc ? "DCPL" : "CPLD"); attr("l_" + k, "class", "mi-l " + (dc ? "warn" : q)); });
      text("mode", mm || "--"); attr("mm", "class", "mi-l " + (mm ? "on" : "none") + (mm && !ms.spooled ? " mi-blink" : ""));
      // Landing
      if (close) {
        var land = gnd.state === "landed", c = gnd.state === "low" ? R : gnd.state === "near" ? AM : TQ, big = land || U_.h(gnd.ft) < 999.5, gt = gearText(s.gear);
        text("lname", land ? "LANDED" : "LANDING"); text("ln", land ? "0" : commas(U_.h(gnd.ft))); attr("lnc", "font-size", big ? 92 : 70); attr("lnc", "y", big ? 253 : 254); text("sink", land ? "" : rate(s.vsi, " ") + " " + U_.FTS()); text("gears", gt[0]); attr("gears", "fill", gt[1]);
        attr("lchip", "fill", c); attr("ln", "fill", c); attr("lc", "color", c);
      }
      // Height above ground, altitude (in the height-warning colours, zones in gauge.js), climb rate, heading
      show("far", gnd.state === "far"); if (gnd.state === "far") text("aglt", feet(gnd.ft / G.FT));
      show("altg", hasAlt); show("vsg", num(s.vsi)); if (hasAlt) { text("altt", feet(s.altitude)); attr("alttc", "fill", ZONE[G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude)] || W); text("vst", rate(s.vsi)); }
      var hd = heading(s.heading); show("hdg", num(s.heading)); text("hdt", hd[0]); text("hdtu", hd[1]);
      // Speed, boost, G-load, fuel
      text("spd", num(s.speed) ? String(Math.round(Math.abs(U_.spd(s.speed)))) : "---");
      show("bsg", G.boostShown(s.boost)); text("bstt", pct(b.reserves) + "%"); attr("bstt", "fill", b.critical ? R : W); attr("bstt", "class", b.critical ? "mi-blink" : ""); attr("bst", "fill", b.critical || b.reserves < 20 ? R : TQ);
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; attr("gbar", "fill", gz === "bad" ? R : gz === "warn" ? AM : TQ); text("gt", num(gm.current) ? Math.abs(gm.current).toFixed(1) : "--");
      show("pk", num(gm.peak)); if (num(gm.peak)) attr("pk", "transform", "translate(" + gX(gm.peak) + " 0)");
      FUELS.forEach(function (q) { fuel(q[0], s[q[0]], r[q[0]], d.trend); }); show("qfuelg", num(s.qfuel)); // some ships have no quantum tank
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, feet: feet, rate: rate, pct: pct, heading: heading, gearText: gearText, landing: landing, groundY: groundY, gX: gX, dash: dash, hullTop: hullTop };
});
