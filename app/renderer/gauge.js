/* Hull and shield gauge: draws the SVG markup as text. No DOM, so the tests can check it.
   Loaded in the renderer as window.MFDGauge, and by the tests with require().

   Layout in a 400 x 400 viewBox:
   - The ship outline (already fitted to a 400 box, nose up) is scaled to SHIP_SCALE around the centre.
   - Hull: the outline is drawn dim, and a bright fill clipped to it covers the bottom part of the ship
     in proportion to hull health. At 100% the whole ship is lit; as hull drops, the top edge of the fill
     moves down from the nose towards the tail. Colour: accent, amber below 50%, red below 25%.
   - Shields: four arcs outside the ship, front at the top, then right, back (bottom), left.
     Each arc has a dim full-length track, and a bright arc centred on it whose length is the shield level. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDGauge = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  var C = 200, SHIP_SCALE = 0.8, ARC_R = 188, ARC_W = 12, ARC_SPAN = 70;
  var FACES = [["front", 0], ["right", 90], ["back", 180], ["left", 270]];
  // Plain stand-in when a ship has no outline: simple arrow-shaped hull.
  var FALLBACK = { d: "M200 15L255 150L335 290L255 300L240 385H160L145 300L65 290L145 150Z", box: { x: 65, y: 15, w: 270, h: 370 } };

  function level(p) { return p < 25 ? "bad" : p < 50 ? "warn" : "ok"; }
  function clamp(p) { return Math.max(0, Math.min(100, p)); }
  function num(v) { return typeof v === "number" && isFinite(v); }
  function r2(v) { return Math.round(v * 100) / 100; }

  // Point on the circle at an angle in degrees, 0 = straight up, clockwise.
  function polar(r, deg) {
    var a = deg * Math.PI / 180;
    return [r2(C + r * Math.sin(a)), r2(C - r * Math.cos(a))];
  }
  // Arc path centred on `mid` degrees, `span` degrees long (0 < span < 180).
  function arc(r, mid, span) {
    var a = polar(r, mid - span / 2), b = polar(r, mid + span / 2);
    return "M" + a[0] + " " + a[1] + "A" + r + " " + r + " 0 0 1 " + b[0] + " " + b[1];
  }

  // Arc from `mid` degrees, `len` degrees long, clockwise (dir 1) or anticlockwise (dir -1).
  function halfArc(r, mid, len, dir) {
    var a = polar(r, mid), b = polar(r, mid + dir * len);
    return "M" + a[0] + " " + a[1] + "A" + r + " " + r + " 0 0 " + (dir > 0 ? 1 : 0) + " " + b[0] + " " + b[1];
  }

  // Top edge (in outline coordinates) of the hull fill for a hull percentage.
  function fillTop(box, hull) {
    return r2(box.y + box.h * (1 - clamp(hull) / 100));
  }

  // ---- Quantum travel ----
  // Shield arcs are hidden while quantum travel is in use: aligning, traveling, cooldown, and idle in NAV mode.
  // "Idle" is the drive's normal resting state (live 2026-12-18: idle in SCM with no jump going on), so idle alone
  // doesn't hide them. master: the master mode ("nav", "scm", "stealth" or "").
  var QT_HIDE = { aligning: 1, traveling: 1, cooldown: 1 };
  function qtHidesShields(state, master) { return !!QT_HIDE[state] || (state === "idle" && master === "nav"); }
  // While traveling: coloured streaks of light rushing past the ship from nose to tail inside a circle. The page is redrawn on every update, so each animation gets a negative delay from the
  // clock (now, ms): a redraw picks it up where it was instead of restarting it.
  // Streaks: [x, length, duration s, phase 0-1, width]. Fixed values, so the pattern doesn't jump between redraws.
  var STREAKS = [[38, 50, 0.9, 0.1, 3], [62, 80, 0.7, 0.55, 4.5], [88, 40, 1.1, 0.3, 3], [112, 70, 0.8, 0.8, 3], [140, 55, 0.95, 0.2, 4.5],
    [168, 90, 0.75, 0.65, 3], [196, 45, 1.05, 0.4, 3], [222, 75, 0.85, 0.05, 4.5], [250, 60, 0.7, 0.7, 3], [276, 85, 1.0, 0.35, 3],
    [302, 50, 0.8, 0.9, 4.5], [330, 70, 0.9, 0.15, 3], [358, 45, 1.1, 0.6, 3], [76, 35, 1.2, 0.95, 2], [184, 35, 1.25, 0.5, 2], [288, 35, 1.15, 0.25, 2]];
  // Near streaks, drawn over the ship for a 2.5D look: wider, longer and faster (closer things pass quicker), so the far
  // ones (STREAKS, behind the ship, a little dimmer) read as distant. Same format.
  var NEAR = [[150, 120, 0.5, 0.2, 6], [236, 140, 0.55, 0.7, 5], [190, 110, 0.6, 0.45, 4], [270, 120, 0.52, 0.05, 6], [118, 130, 0.58, 0.85, 5]];
  // Streak colours (fixed, not the theme): cyan, light green, white, violet, taken in turn. Each streak is a thin
  // rounded bar that fades from clear at its tail (top) to full colour at its head (bottom, the way it moves).
  var QT_COLOURS = ["#4fe6ff", "#9dffb8", "#ffffff", "#b98cff"];
  function delay(now, dur, phase) { return -r2(((now / 1000) + phase * dur) % dur) + "s"; }
  function qtDefs(id) {
    var h = '<defs><clipPath id="' + id + '-qc"><circle cx="200" cy="200" r="196"/></clipPath>';
    QT_COLOURS.forEach(function (c, i) {
      h += '<linearGradient id="' + id + "-qg" + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="' + c + '"/></linearGradient>';
    });
    return h + "</defs>";
  }
  // One layer of streaks; cls "qt-far" (behind the ship) or "qt-near" (over it). first: colour offset, so the layers differ.
  function streaks(now, id, list, cls, first) {
    var h = '<g class="qt ' + cls + '" clip-path="url(#' + id + '-qc)">';
    list.forEach(function (s, i) {
      h += '<rect class="qt-streak" x="' + r2(s[0] - s[4] / 2) + '" y="0" width="' + s[4] + '" height="' + s[1] + '" rx="' + r2(s[4] / 2) +
        '" fill="url(#' + id + "-qg" + ((i + first) % QT_COLOURS.length) + ')" style="animation-duration:' + s[2] + "s;animation-delay:" + delay(now, s[2], s[3]) + '"/>';
    });
    return h + "</g>";
  }

  // The streaks on their own, for a page that draws its own ship (drake.js). which: "far" (behind) or "near" (over it).
  function qtLayer(which, now) {
    var id = "qtl-" + which;
    return '<svg viewBox="0 0 400 400">' + qtDefs(id) + (which === "far" ? streaks(now, id, STREAKS, "qt-far", 0) : streaks(now, id, NEAR, "qt-near", 2)) + "</svg>";
  }

  // Landing gear mark (user 2026-12-20): while the gear is down, three wheel symbols on the silhouette like a
  // three-green gear panel: nose wheel on the centre line a fifth of the way down, two mains wide at 70%. The game
  // doesn't say where a ship's gear really is, so the places are fixed shares of the outline's box. Green when
  // deployed, amber and blinking while deploying or retracting, nothing when up. t: the ship's offset in the gauge.
  function gearMark(state, box, t) {
    if (state !== "deployed" && state !== "deploying" && state !== "retracting") return "";
    var pts = [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]], s = SHIP_SCALE;
    var h = '<g class="g-gear' + (state === "deployed" ? "" : " g-gear-move") + '" aria-label="Gear ' + state + '">';
    pts.forEach(function (p) {
      var x = r2(t + (box.x + box.w * p[0]) * s), y = r2(t + (box.y + box.h * p[1]) * s);
      h += '<g transform="translate(' + x + " " + y + ')"><rect class="g-gw" x="-8" y="-13" width="16" height="26" rx="5"/>' +
        '<line class="g-gs" x1="-8" y1="0" x2="8" y2="0"/></g>';
    });
    return h + "</g>";
  }

  // True when at least one shield face has a value. Then a face without one is a face the ship doesn't have.
  function hasFace(sh) { return !!sh && FACES.some(function (f) { return num(sh[f[0]]); }); }

  // opts: {shape: {d, box} or null, hull: number or null, shields: {front, right, back, left} or null, id: unique id,
  //        qt: quantum travel state ("off", "idle", "aligning", "traveling", "cooldown" or ""), master: master mode, now: clock in ms}
  function svg(opts) {
    var shape = opts.shape || FALLBACK, box = shape.box, id = opts.id || "hg";
    var hull = num(opts.hull) ? clamp(opts.hull) : null;
    var t = r2(C * (1 - SHIP_SCALE));
    var h = '<svg class="gauge-svg' + (opts.qt === "traveling" ? " qt-on" : "") + '" viewBox="0 0 400 400" role="img" aria-label="Hull ' + (hull === null ? "no data" : Math.round(hull) + "%") + (opts.qt === "traveling" ? ", quantum travel" : "") + '">';
    h += '<defs><clipPath id="' + id + '"><path d="' + shape.d + '"/></clipPath></defs>';
    var qt = opts.qt === "traveling", now = num(opts.now) ? opts.now : 0;
    if (qt) h += qtDefs(id) + streaks(now, id, STREAKS, "qt-far", 0); // behind the ship
    h += '<g transform="translate(' + t + " " + t + ") scale(" + SHIP_SCALE + ')">';
    h += '<path class="g-hull-bg' + (opts.shape ? "" : " g-fallback") + '" d="' + shape.d + '"/>';
    if (hull !== null && hull > 0) {
      var top = fillTop(box, hull);
      h += '<rect class="g-hull g-' + level(hull) + '" clip-path="url(#' + id + ')" x="0" y="' + top + '" width="400" height="' + r2(400 - top) + '"/>';
    }
    h += "</g>";
    h += gearMark(opts.gear, box, t);
    if (qt) h += streaks(now, id, NEAR, "qt-near", 2); // over the ship
    var sh = opts.shields || null, any = hasFace(sh);
    if (!qtHidesShields(opts.qt, opts.master)) FACES.forEach(function (f) {
      var v = sh && sh[f[0]];
      if (any && !num(v)) return; // the ship has no shield on this side (e.g. a front/back layout): no arc at all
      h += '<path class="g-track" d="' + arc(ARC_R, f[1], ARC_SPAN) + '"/>';
      // Shield (user 2026-12-20: less solid than the ship, glass-like): a soft blurred halo, the arc itself in a
      // lighter, translucent tint, a bright thin rim on its outer edge and a fainter one inside (like the edges of a
      // glass pane), and a soft glint that slides along it now and then (delay from the clock, so redraws don't
      // restart it).
      if (num(v) && v > 0) {
        var d = arc(ARC_R, f[1], ARC_SPAN * clamp(v) / 100), lv = level(clamp(v));
        var span = ARC_SPAN * clamp(v) / 100, ph = (f[1] / 360) * 0.6;
        // Glint (user 2026-12-20): starts at the middle of the arc and spreads out to both ends: two half arcs
        // drawn from the middle outwards, each with one dash that runs from its start to its end.
        var gd = 'pathLength="100" style="animation-delay:' + delay(now, 5, ph) + '"';
        h += '<g class="g-sh g-' + lv + '"><path class="g-sh-halo" d="' + d + '"/><path class="g-shield g-' + lv + '" d="' + d + '"/>' +
          '<path class="g-sh-rim" d="' + arc(ARC_R + ARC_W / 2 - 1.5, f[1], span) + '"/><path class="g-sh-in" d="' + arc(ARC_R - ARC_W / 2 + 1.5, f[1], span) + '"/>' +
          '<path class="g-sh-glint" d="' + halfArc(ARC_R + 1, f[1], span / 2, 1) + '" ' + gd + '/>' +
          '<path class="g-sh-glint" d="' + halfArc(ARC_R + 1, f[1], span / 2, -1) + '" ' + gd + "/></g>";
      }
    });
    return h + "</svg>";
  }

  // ---- Altitude gauge (Ship page, its own column right of the hull gauge) ----
  // Vertical bar on a log scale from 1 ft (bottom) to 1,000,000 ft (top), so it reads well from landing pads to the
  // edge of the atmosphere without rescaling. Readout on top, height above the ground (AGL) and climb rate under it.
  // Feet throughout (user 2026-12-19). The game sends metres: alt (above sea level, only near a planet), agl (above
  // the ground), vsi (m/s, climbing positive).
  // Colours (user 2026-12-19): the gauge uses the theme; only the pointer and level line use --cmp (the complement of
  // the accent). The fill changes colour as the ground gets closer (AGL, or altitude without it): theme accent above
  // 15,000 ft, yellow below 15,000, amber below 10,000, red below 5,000 (ALT_ZONES).
  var FT = 3.28084, ALT_TOP = 6; // log10 of the top of the scale (1,000,000 ft)
  var ALT_ZONES = [[5000, "z3"], [10000, "z2"], [15000, "z1"]];
  function ft(m) { return num(m) ? m * FT : null; }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  // Metres in, feet out: "54,321 ft", or "328k ft" from 100,000 ft.
  function altText(m) {
    if (!num(m)) return "--";
    var f = Math.abs(m * U.k()), sign = m < 0 ? "\u2212" : "";
    return sign + (f >= 100000 ? Math.round(f / 1000) + "k" : commas(f)) + '<tspan class="alt-u"> ' + U.ft() + "</tspan>";
  }
  // Height on the bar, 0 (bottom) to 1 (top), from metres.
  function altFrac(m) { return num(m) ? Math.max(0, Math.min(1, Math.log10(Math.max(1, m * FT)) / ALT_TOP)) : 0; }
  // Fill colour zone from metres above the ground: "hi" (theme accent), then z1, z2, z3 as the ground gets closer.
  function altZone(m) {
    var f = ft(m);
    if (f === null) return "hi";
    for (var i = 0; i < ALT_ZONES.length; i++) if (f < ALT_ZONES[i][0]) return ALT_ZONES[i][1];
    return "hi";
  }
  function altTape(alt, agl, vsi, dens) {
    var top = 62, bot = 360, x = 30, w = 18, y = r2(bot - (bot - top) * altFrac(alt));
    var yAt = function (f) { return r2(bot - (bot - top) * Math.log10(f) / ALT_TOP); };
    var h = '<svg class="alt-svg" viewBox="0 0 96 444" role="img" aria-label="Altitude">';
    h += '<text class="alt-k" x="48" y="16">ALT</text><text class="alt-v" x="48" y="46">' + altText(alt) + "</text>";
    h += '<rect class="alt-track" x="' + x + '" y="' + top + '" width="' + w + '" height="' + (bot - top) + '"/>';
    h += '<rect class="alt-fill alt-' + altZone(num(agl) ? agl : alt) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + r2(bot - y) + '"/>';
    [[1, "10"], [2, "100"], [3, "1k"], [4, "10k"], [5, "100k"], [6, "1M"]].forEach(function (t) {
      var ty = r2(bot - (bot - top) * t[0] / ALT_TOP);
      h += '<path class="alt-tick" d="M' + (x + w) + " " + ty + "h6\"/>" + '<text class="alt-l" x="' + (x + w + 9) + '" y="' + r2(ty + 4) + '">' + U.mark(t[1]) + "</text>";
    });
    // Zone marks inside the track at 15,000, 10,000 and 5,000 ft, in the colour that starts there.
    ALT_ZONES.forEach(function (z) { h += '<path class="alt-zm alt-' + z[1] + '" d="M' + x + " " + yAt(z[0]) + "h5\"/>"; });
    // Pointer on the left of the bar at the current altitude, and a level line across it: the complementary colour.
    h += '<path class="alt-ptr" d="M' + (x - 2) + " " + y + "l-12 -8v16Z\"/>" + '<path class="alt-lvl" d="M' + (x - 2) + " " + y + "h" + (w + 4) + '"/>';
    h += '<text class="alt-s" x="48" y="388">AGL ' + altText(agl) + "</text>";
    var up = num(vsi) && vsi > 0.15, dn = num(vsi) && vsi < -0.15;
    h += '<text class="alt-s' + (dn ? " alt-dn" : "") + '" x="48" y="412">' + (up ? "\u25B2 " : dn ? "\u25BC " : "") +
      (num(vsi) ? commas(Math.abs(vsi * U.k())) : "--") + '<tspan class="alt-u"> ' + U.fts() + "</tspan></text>";
    // Air density (kg/m3; about 1.2 at sea level on Earth-like planets), 2026-12-20.
    h += '<text class="alt-s" x="48" y="436"><tspan class="alt-u">AIR </tspan>' + (num(dens) ? dens.toFixed(dens < 0.1 ? 3 : 2) : "--") + '<tspan class="alt-u"> kg/m\u00B3</tspan></text>';
    return h + "</svg>";
  }

  // ---- Boost gauge (Ship page, a strip across the top; user 2026-12-20) ----
  // Reserves as 20 slanted segments like forward slashes (thinned 2026-12-20), lit a whole segment at a time (like the EVA gauges'
  // stepped fill). Own colours, not the altitude gauge's: a fixed blue-to-violet "plasma" run along the bar.
  // While boosting the lit segments glow and a thin white line under them shows thrust output. Critical (reserves too
  // low, boost cut out until they refill): segments and readout red, label blinking.
  // b = {engaged, output (0-100), reserves (0-100), critical}; any part may be missing.
  var BOOST_N = 20, BOOST_FROM = [47, 107, 255], BOOST_TO = [199, 125, 255];
  function boostLit(p) { return num(p) ? Math.min(BOOST_N, Math.max(0, Math.ceil(clamp(p) / 100 * BOOST_N - 1e-9))) : 0; }
  function boostColor(i) {
    var t = BOOST_N > 1 ? i / (BOOST_N - 1) : 0;
    return "#" + BOOST_FROM.map(function (a, k) { return ("0" + Math.round(a + (BOOST_TO[k] - a) * t).toString(16)).slice(-2); }).join("");
  }
  // The game sends boost all the time (not optional like altitude), so the gauge shows only while boost is in use:
  // engaged, critical, or reserves not yet refilled (user 2026-12-20). Idle with full reserves (live: engaged false,
  // reserves 1) -> hidden.
  function boostShown(b) { return !!b && (!!b.engaged || !!b.critical || (num(b.reserves) && b.reserves < 99.5)); }
  function boostBar(b) {
    b = b || {};
    var p = b.reserves, n = boostLit(p), x0 = 84, top = 6, bot = 32, w = 7, gap = 10, sk = 9;
    var h = '<svg class="bst-svg' + (b.engaged ? " bst-on" : "") + (b.critical ? " bst-crit" : "") + '" viewBox="0 0 490 40" role="img" aria-label="Boost">';
    h += '<text class="bst-k" x="0" y="26">BOOST</text>';
    for (var i = 0; i < BOOST_N; i++) {
      var x = x0 + i * (w + gap), lit = i < n;
      h += '<path class="bst-s' + (lit ? " bst-lit" : "") + '"' + (lit ? ' fill="' + boostColor(i) + '"' : "") +
        ' d="M' + (x + sk) + " " + top + "h" + w + "L" + (x + w) + " " + bot + "h" + -w + 'Z"/>';
    }
    var span = BOOST_N * (w + gap) - gap + sk;
    if (b.engaged && num(b.output)) h += '<rect class="bst-out" x="' + x0 + '" y="36" width="' + r2(span * clamp(b.output) / 100) + '" height="3"/>';
    h += '<text class="bst-v" x="490" y="27">' + (num(p) ? Math.round(clamp(p)) + '<tspan class="bst-u">%</tspan>' : "--") + "</text>";
    return h + "</svg>";
  }

  // ---- G-meter (Ship page, between the hull gauge and fuel; user 2026-12-20) ----
  // Current G-load on a 0 to 15 G bar with a tick every G, coloured by load: theme accent, amber from 5 G, red from
  // 9 G (first guesses; G-LOC territory). A marker above the bar shows the peak since the last reset
  // (v_ifcs_reset_gmeter_max); peaks past the end of the scale pin to the end. Readout "4.2 G", peak under it.
  // g = {current, peak} in G.
  var G_MAX = 15, G_ZONES = [[9, "bad"], [5, "warn"]];
  function gZone(v) { v = Math.abs(v); for (var i = 0; i < G_ZONES.length; i++) if (v >= G_ZONES[i][0]) return G_ZONES[i][1]; return "ok"; }
  function gText(v) { return num(v) ? (Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : String(Math.round(Math.abs(v)))) : "--"; }
  function gBar(g) {
    g = g || {};
    var c = g.current, pk = g.peak, x0 = 84, x1 = 392, y = 16, hh = 14, span = x1 - x0;
    var at = function (v) { return r2(x0 + span * Math.min(G_MAX, Math.abs(v)) / G_MAX); };
    var h = '<svg class="gm-svg" viewBox="0 0 490 44" role="img" aria-label="G-meter">';
    h += '<text class="gm-k" x="0" y="28">G-LOAD</text>';
    h += '<rect class="gm-track" x="' + x0 + '" y="' + y + '" width="' + span + '" height="' + hh + '"/>';
    // Zone bands under the ticks, faint, so the pilot sees where amber and red start.
    h += '<rect class="gm-zb gm-warn" x="' + at(5) + '" y="' + (y + hh - 3) + '" width="' + r2(at(9) - at(5)) + '" height="3"/>';
    h += '<rect class="gm-zb gm-bad" x="' + at(9) + '" y="' + (y + hh - 3) + '" width="' + r2(x1 - at(9)) + '" height="3"/>';
    if (num(c)) h += '<rect class="gm-fill gm-' + gZone(c) + '" x="' + x0 + '" y="' + y + '" width="' + r2(at(c) - x0) + '" height="' + hh + '"/>';
    for (var i = 1; i < G_MAX; i++) h += '<path class="gm-tick" d="M' + at(i) + " " + y + "v" + (i % 5 ? 4 : hh) + '"/>';
    [0, 5, 10, 15].forEach(function (v) { h += '<text class="gm-l" x="' + at(v) + '" y="' + (y + hh + 12) + '">' + v + "</text>"; });
    if (num(pk)) h += '<path class="gm-pk" d="M' + at(pk) + " " + (y - 1) + 'l-6 -9h12Z"/>';
    h += '<text class="gm-v" x="490" y="24">' + gText(c) + '<tspan class="gm-u"> G</tspan></text>';
    h += '<text class="gm-p" x="490" y="41">PEAK ' + gText(pk) + "</text>";
    return h + "</svg>";
  }

  return { U: U, gearMark: gearMark, qtLayer: qtLayer, gBar: gBar, gZone: gZone, gText: gText, G_MAX: G_MAX, boostBar: boostBar, boostShown: boostShown, boostLit: boostLit, BOOST_N: BOOST_N, altTape: altTape, altText: altText, altFrac: altFrac, altZone: altZone, ALT_ZONES: ALT_ZONES, FT: FT, svg: svg, hasFace: hasFace, qtHidesShields: qtHidesShields, arc: arc, polar: polar, fillTop: fillTop, level: level, FALLBACK: FALLBACK, ARC_R: ARC_R, ARC_W: ARC_W, SHIP_SCALE: SHIP_SCALE };
});
