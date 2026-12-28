/* Drake Ship page: the "used cockpit" look (user 2026-12-23, from the mockup "C"). Shown for themes with
   "cockpit": "drake" in config.json, in place of the normal Ship page. The metalwork is one picture
   (img/drake-panel.png, made by tools/make-drake-panel.js); this file draws the instruments on it.

   Unlike the other pages this one is built once (html) and then only updated (create().update), because a page
   rebuilt 20 times a second can't have turning drums or falling flaps.
   - Speed and altitude: numbered drums turning behind a fixed needle, with the last zeros painted beside it, and a
     split-flap counter with the exact figure. Altitude counts thousands of feet, or hundreds below 10,000 ft
     (above sea level or above ground), and turns yellow / amber / red near the ground (the zones in gauge.js).
     No reading (altitude in space): an OFF flag covers the drum.
   - Ship screen: the outline as pixels, lit from the tail up by hull; shield arcs as pixels; gear marks; hull %.
   - Boost and G-load dials, two edgewise fuel meters, AGL / vertical speed / air density flaps, flight lamps.
   The first part has no DOM, so the tests can check it. Coordinates are safe-area pixels (750 x 745). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"), require("./cockpit.js"), require("./quantum.js"), require("./landing.js"));
  else root.MFDDrake = factory(root.MFDGauge, root.MFDCockpit, root.MFDQuantum, root.MFDLanding);
})(typeof self !== "undefined" ? self : this, function (G, CK, QM, LG) {
  "use strict";
  var U = G.U; // units on screen (units.js)

  var CR = "#ffd99a", CO = "#ff8058", RED = "#ff5a3c";
  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return Math.round(v * 10) / 10; }
  function pad(s, n) { s = String(s); while (s.length < n) s = "0" + s; return s; }

  // ---- Readings to flap text (always exactly n characters) ----
  function dashes(n) { return new Array(n + 1).join("-"); }
  function speedText(v) { return num(v) ? pad(Math.min(9999, Math.round(Math.abs(v))), 4) : dashes(4); }
  // Feet: "47391"; "-0120" below sea level; "0328k" from 100,000 ft; dashes for nonsense (in space the game sends huge figures).
  function feetText(m) {
    if (!num(m) || Math.abs(m * U.k()) >= 9999500) return dashes(5);
    var v = Math.round(m * U.k());
    if (v < 0) return "-" + pad(Math.min(9999, -v), 4);
    return v < 100000 ? pad(v, 5) : pad(Math.round(v / 1000), 4) + "k";
  }
  function vsText(ms) { return num(ms) ? pad(Math.min(9999, Math.round(Math.abs(ms * U.k()))), 4) : dashes(4); }
  function pctText(p) { return num(p) ? pad(Math.round(clamp(p, 0, 100)), 3) : dashes(3); }
  function gText(g) { if (!num(g)) return "--.-"; var s = Math.min(99.9, Math.abs(g)).toFixed(1); return s.length < 4 ? " " + s : s; }
  function right(s, n) { while (s.length < n) s = " " + s; return s.slice(0, n); }
  function etaText(s) { var t = QM.eta(s); return num(s) ? right(t.length < 5 ? "0" + t : t, 7) : "  --:--"; }
  function landText(l) { var t = (l.landed ? "LANDED" : "LANDING") + "  GEAR " + (l.gear === "deployed" ? "DOWN" : "MOVING"); while (t.length < 20) t += " "; return t; }
  function destText(s) { s = String(s || "NOT GIVEN").toUpperCase().slice(0, 20); while (s.length < 20) s += " "; return s; }
  function airText(d) { return num(d) ? Math.min(9.99, Math.max(0, d)).toFixed(2) : "-.--"; }

  // Altitude drum: feet per number. Hundreds when low (above sea level or ground), but only while three digits are enough.
  // In metres (user 2026-12-28) hundreds start below 3,000 m.
  function altUnit(altFt, aglFt) {
    var low = Math.min(altFt, num(aglFt) && aglFt >= 0 ? aglFt : altFt) < (U.metric() ? 3000 : 10000);
    return low && altFt < 99900 ? 100 : 1000;
  }

  // The numbers in view on a drum at position v (in numbers, e.g. 24.3): [{k, y, s}], k = the number, y = px above the
  // needle, s = how squashed it is by the curve. half: the marks between the numbers.
  var STEP = 24, DR = 94;
  function drumItems(v, half) {
    var out = [];
    for (var j = -4; j <= 4; j++) {
      var k = Math.floor(v) + j + (half ? 0.5 : 0), a = (k - v) * STEP * Math.PI / 180;
      out.push(Math.abs(a) >= Math.PI / 2 ? { k: k, y: 0, s: 0 } : { k: k, y: f1(DR * Math.sin(a)), s: Math.round(Math.cos(a) * 1000) / 1000 });
    }
    return out;
  }

  // ---- Pixel ship ----
  var N = 52, CELL = 4, SHIP = 37; // screen cells, px per cell in the drawing, ship length in cells
  function flatten(d) {
    var tk = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [], i = 0, c = "", x = 0, y = 0, poly = null, polys = [];
    function n() { return +tk[i++]; }
    while (i < tk.length) {
      if (/[A-Za-z]/.test(tk[i])) c = tk[i++];
      if (c === "M") { x = n(); y = n(); poly = [[x, y]]; polys.push(poly); c = "L"; }
      else if (c === "L") { x = n(); y = n(); poly.push([x, y]); }
      else if (c === "H") { x = n(); poly.push([x, y]); }
      else if (c === "V") { y = n(); poly.push([x, y]); }
      else if (c === "C") {
        var a = [n(), n(), n(), n(), n(), n()];
        for (var t = 0.25; t <= 1; t += 0.25) {
          var u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t;
          poly.push([p * x + q * a[0] + r * a[2] + s * a[4], p * y + q * a[1] + r * a[3] + s * a[5]]);
        }
        x = a[4]; y = a[5];
      } else if (c === "Z" || c === "z") { if (i < tk.length && !/[A-Za-z]/.test(tk[i])) break; }
      else break; // a command the cleaned outlines don't use
    }
    return polys;
  }
  // Inside the shape (nonzero winding, as SVG fills it).
  function inside(polys, px, py) {
    var w = 0;
    for (var m = 0; m < polys.length; m++) {
      var p = polys[m];
      for (var a = 0, b = p.length - 1; a < p.length; b = a++) {
        var y1 = p[b][1], y2 = p[a][1];
        if ((y1 > py) !== (y2 > py) && px < p[b][0] + (p[a][0] - p[b][0]) * (py - y1) / (y2 - y1)) w += y2 > y1 ? 1 : -1;
      }
    }
    return w !== 0;
  }
  function cell(a, b) { return "M" + a * CELL + " " + b * CELL + "h3v3h-3z"; }
  // Outline -> {path: every ship pixel, top, bottom: first and last row, cells: how many}
  function raster(shape) {
    var polys = flatten(shape.d), path = "", n = 0, top = N, bottom = 0, k = 370 / SHIP;
    for (var b = 0; b < N; b++) for (var a = 0; a < N; a++) {
      if (!inside(polys, 200 + (a + 0.5 - N / 2) * k, 200 + (b + 0.5 - N / 2) * k)) continue;
      path += cell(a, b); n++; if (b < top) top = b; if (b > bottom) bottom = b;
    }
    return { path: path, top: n ? top : 0, bottom: n ? bottom : 0, cells: n };
  }
  // First lit row for a hull percentage: the light drops from the nose to the tail as hull falls.
  function litFrom(r, hull) { return num(hull) ? Math.round(r.top + (r.bottom + 1 - r.top) * (1 - clamp(hull, 0, 100) / 100)) : N; }
  // Shield arcs: pixels in a ring, 36 degrees either side of each face's middle. [lit, unlit] paths for a level.
  var RING = null;
  function ring() {
    if (RING) return RING;
    RING = { front: [], right: [], back: [], left: [] };
    var mids = { front: 0, right: 90, back: 180, left: -90 };
    for (var b = 0; b < N; b++) for (var a = 0; a < N; a++) {
      var X = a + 0.5 - N / 2, Y = b + 0.5 - N / 2, r = Math.sqrt(X * X + Y * Y);
      if (r < 22 || r >= 24.6) continue;
      var an = Math.atan2(X, -Y) * 180 / Math.PI;
      for (var f in mids) { var q = Math.abs(((an - mids[f] + 540) % 360) - 180); if (q < 36) RING[f].push([a, b, q]); }
    }
    return RING;
  }
  function shieldPaths(face, level) {
    var on = "", off = "";
    ring()[face].forEach(function (c) { if (c[2] < 0.36 * clamp(level, 0, 100)) on += cell(c[0], c[1]); else off += cell(c[0], c[1]); });
    return [on, off];
  }

  // ---- Markup (static; every moving part has a data-k name) ----
  function at(l, t, w, h) { return "left:" + l + "px;top:" + t + "px" + (w ? ";width:" + w + "px;height:" + h + "px" : ""); }
  function txt(cx, cy, s, cls, key) { return '<span class="dk-t ' + (cls || "") + '" style="' + at(cx, cy) + '"' + (key ? ' data-k="' + key + '"' : "") + ">" + s + "</span>"; }
  // The landing on the pixel screen: a ship seen from the front comes down to hatched ground beside a height scale. The ship
  // moves a whole pixel (PX) at a time.
  var CRAFT = ["...........####...........", "..........######..........", ".........##....##.........", "###......########......###", "###..################..###", "##########################", "###..################..###", "###...##############...###", ".......##........##.......", ".......##........##.......", "......####......####......"];
  var PX = 5, G0 = 212, LSPAN = 185, LTRIP = 145;
  function dots(list) { return list.map(function (p) { return "M" + p[0] + " " + p[1] + "h4v4h-4z"; }).join(""); }
  function landY(ft) { return Math.round((G0 - CRAFT.length * PX - LG.part(ft, LG.ent("drake")) * LTRIP) / PX) * PX; } // top of the ship
  function landPic() {
    var ship = [], beam = [], gr = [], i, j;
    CRAFT.forEach(function (r, j) { for (i = 0; i < r.length; i++) if (r[i] === "#") ship.push([88 + i * PX, j * PX]); });
    for (j = 2; j < 42; j += 10) [118, 128, 173, 183].forEach(function (x) { beam.push([x, j], [x, j + 40], [x, j + 80], [x, j + 120]); });
    for (i = 0; i < 54; i++) for (j = 0; j < 4; j++) if ((i + j) % 6 < 3 || !j) gr.push([12 + i * PX, G0 + j * PX]);
    return '<svg class="dk-lp" viewBox="0 0 294 254"><clipPath id="dk-air"><rect x="0" y="0" width="294" height="' + (G0 - 4) + '"/></clipPath><path d="' + dots(gr) + '" fill="#d8923c"/><path d="M74 27V' + G0 + '" stroke="#d8923c" stroke-width="2" opacity=".6"/>' +
      [3000, 1500, 500, 250].map(function (v) { var y = f1(G0 - LG.part(v, LG.ent("drake")) * LSPAN); return '<path d="M62 ' + y + 'h12" stroke="#d8923c" stroke-width="2.5"/><text x="56" y="' + f1(y + 5) + '" text-anchor="end">' + U.mark(v) + "</text>"; }).join("") +
      '<g data-k="lc"><path data-k="lar" d="M0 0l10 -6v12z"/><g clip-path="url(#dk-air)"><g data-k="lbm" opacity=".45"><path d="' + dots(beam) + '"/></g></g><g data-k="lsh"><path d="' + dots(ship) + '"/></g></g><text x="149" y="248" text-anchor="middle" letter-spacing="4" class="w">GROUND</text></svg>';
  }
  // Split-flap counter centred on cx, cy. widths: px per flap.
  function flaps(key, cx, cy, widths, h, size, cls) {
    var W = widths.reduce(function (a, b) { return a + b + 2; }, 6), half = '<u></u></i><i class="';
    return '<span class="dk-fl ' + (cls || "") + '" data-k="' + key + '" style="' + at(f1(cx - W / 2), cy - h / 2 - 4, W, h + 8) + ";--h:" + h + "px;--s:" + size + 'px">' +
      widths.map(function (w) { return '<b class="dk-f" style="width:' + w + 'px"><i class="t">' + half + 'b">' + half + 'lt">' + half + 'lb"><u></u></i></b>'; }).join("") + "</span>";
  }
  function same(w, n) { var a = []; while (n--) a.push(w); return a; }
  function drum(key, X, name, unit) {
    var items = "", x = X + 10, y = 148, i;
    for (i = 0; i < 9; i++) items += '<i class="n"></i>';
    for (i = 0; i < 9; i++) items += '<i class="m"></i>';
    return txt(X + 51, 133, name) + '<div class="dk-drum" data-k="' + key + '" style="' + at(x, y, 50, 182) + '">' + items + '<div class="dk-shade"></div>' +
      '<div class="dk-flag">OFF</div></div>' +
      '<svg class="dk-ndl" style="' + at(x + 41, y + 82, 16, 18) + '" viewBox="0 0 16 18"><path d="M0 9L11 2h5v14h-5z"/></svg>' +
      '<span class="dk-z" data-k="' + key + 'z" style="' + at(x + 59, y + 78) + '"></span><span class="dk-u" style="' + at(x + 60, y + 102) + '">' + unit + "</span>";
  }
  function pol(r, a) { return [f1(r * Math.sin(a * Math.PI / 180)), f1(-r * Math.cos(a * Math.PI / 180))]; }
  function dialAngle(v) { return -130 + 260 * clamp(v, 0, 1); }
  // Round dial centred on cx, 460. labels: evenly spaced (blank = tick only); zones: [from, to, colour], 0 to 1.
  function dial(key, cx, name, labels, zones, peak) {
    var R = 60, s = '<circle r="59" fill="#050606"/><circle r="57.5" fill="none" stroke="url(#dk-rim)" stroke-width="4.5"/><circle r="53" fill="#171008"/>', n = labels.length - 1;
    zones.forEach(function (z) { s += '<path d="M' + pol(50, dialAngle(z[0])) + "A50 50 0 0 1 " + pol(50, dialAngle(z[1])) + '" fill="none" stroke="' + z[2] + '" stroke-width="4"/>'; });
    for (var k = 0; k <= n * 5; k++) { var a = dialAngle(k / (n * 5)), M = k % 5 === 0; s += '<path d="M' + pol(51, a) + "L" + pol(M ? 40 : 45, a) + '" stroke="' + CR + '" stroke-width="' + (M ? 2.4 : 1.2) + '"/>'; }
    labels.forEach(function (l, i) { var p = pol(30, dialAngle(i / n)); s += '<text x="' + p[0] + '" y="' + (p[1] + 5) + '">' + l + "</text>"; });
    s += '<text class="dk-dn" y="28" data-k="' + key + 'n">' + name + "</text>";
    if (peak) s += '<path data-k="' + key + 'p" d="M-5 -53h10L0 -43z" fill="#fff3dc" style="display:none"/>';
    s += '<g data-k="' + key + '" transform="rotate(-130)"><path d="M-3.4 14L-2.6 -26L0 -47L2.6 -26L3.4 14Z" fill="' + CO + '"/><circle r="7" fill="#23282a" stroke="#6b756f"/></g>' +
      '<path d="M' + pol(46, -58) + "A46 46 0 0 1 " + pol(46, 18) + '" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="12"/>';
    return '<svg class="dk-dial" style="' + at(cx - R, 460 - R, 120, 120) + '" viewBox="-60 -60 120 120" role="img" aria-label="' + name + '">' + s + "</svg>";
  }
  var MX0 = 20, MX1 = 214;
  function meterX(p) { return f1(MX0 + (MX1 - MX0) * clamp(p, 0, 100) / 100); }
  function meter(key, y) {
    var s = '<rect width="234" height="64" rx="5" fill="#0d0905"/><rect x="3" y="3" width="228" height="58" rx="3" fill="url(#dk-lit)"/>' +
      '<rect x="' + MX0 + '" y="26" width="' + f1((MX1 - MX0) * 0.2) + '" height="7" fill="' + RED + '"/><path d="M' + MX0 + " 33.5H" + MX1 + '" stroke="' + CR + '" stroke-width="1.5"/>';
    for (var k = 0; k <= 20; k++) s += '<path d="M' + meterX(k * 5) + " 33V" + (k % 5 ? 25 : 19) + '" stroke="' + CR + '" stroke-width="' + (k % 5 ? 1.3 : 2.6) + '"/>';
    [["E", 0], ["\u00BC", 25], ["\u00BD", 50], ["\u00BE", 75], ["F", 100]].forEach(function (q) { s += '<text class="' + (q[1] ? "" : "e") + '" x="' + meterX(q[1]) + '" y="16" text-anchor="middle">' + q[0] + "</text>"; });
    s += '<text class="nm" x="12" y="54" data-k="' + key + 'n"></text><text class="pc" x="222" y="54" text-anchor="end" data-k="' + key + 't"></text>' +
      '<g data-k="' + key + '" transform="translate(' + MX0 + ')"><rect x="1.5" y="6" width="4" height="54" fill="#000" opacity=".5"/><rect x="-2" y="4" width="4" height="56" fill="#ff6a3c"/><rect x="-.6" y="4" width="1.2" height="56" fill="#ffd0b0"/></g>' +
      '<path d="M3 6a3 3 0 0 1 3-3H228a3 3 0 0 1 3 3V15Q117 21 3 15z" fill="#fff" opacity=".06"/>';
    return '<svg class="dk-meter" style="' + at(258, y, 234, 64) + '" viewBox="0 0 234 64" role="img" aria-label="Fuel">' + s + "</svg>";
  }
  var LAMPS = ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"];
  var LAMP_TEXT = ["CPLD", "GSAFE", "STAB", "GCMP", "ESP", "CRUISE", "SPDLM", "PROX"];

  function html() {
    var h = '<div class="dk"><svg width="0" height="0" style="position:absolute"><defs><linearGradient id="dk-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b0a38f"/><stop offset=".45" stop-color="#5a5148"/><stop offset="1" stop-color="#1b1713"/></linearGradient>' +
      '<linearGradient id="dk-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1307"/><stop offset="1" stop-color="#523814"/></linearGradient></defs></svg>';
    h += '<span class="dk-clock" data-k="clockbox"></span>';
    h += drum("spd", 112, "SPEED", U.mph()) + flaps("spdf", 163, 360, same(17, 4), 28, 23);
    h += drum("alt", 536, "ALTITUDE", U.ft()) + flaps("altf", 587, 360, same(14, 5), 28, 20);
    h += '<div class="dk-crt" style="' + at(228, 126, 294, 254) + '"><div class="dk-qt" data-k="qfar"></div><svg class="dk-ship" viewBox="0 0 208 208" role="img" aria-label="Hull and shields"><defs><clipPath id="dk-lit-rows"><rect data-k="cut" x="0" y="208" width="208" height="208"/></clipPath></defs>' +
      '<path d="M104 0V208M0 104H208" stroke="#d8923c" opacity=".22"/><path data-k="hull0" class="dim"/><path data-k="hull1" clip-path="url(#dk-lit-rows)"/>' +
      ["front", "right", "back", "left"].map(function (f) { return '<path data-k="off_' + f + '" class="dim"/><path data-k="on_' + f + '"/>'; }).join("") + '<g data-k="gear"></g></svg>' +
      landPic() + '<div class="dk-qt" data-k="qnear"></div><span class="dk-note" data-k="note"></span><span class="dk-hull"><small>HULL</small><b data-k="hullt"></b></span><div class="dk-scan"></div></div>';
    h += dial("bst", 177, "BOOST", ["", "25", "50", "75", ""], [[0, 0.2, RED]]) + flaps("bstf", 169, 525, same(15, 3), 22, 19) + txt(211, 525, "%");
    h += dial("g", 573, "G-LOAD", ["", "5", "10", ""], [[5 / 15, 9 / 15, "#f0a848"], [9 / 15, 1, RED]], true) + flaps("gf", 565, 525, [15, 15, 8, 15], 22, 19) + txt(611, 525, "G");
    h += meter("fuel", 402) + meter("qfuel", 472);
    h += '<div class="dk-low">' + txt(138, 570, "AGL", "d") + flaps("aglf", 211, 570, same(17, 5), 20, 18) + txt(275, 570, U.ft(), "d") + txt(309, 570, "V/S", "d") + txt(334, 570, "", "vs", "vsa") +
      flaps("vsf", 386, 570, same(17, 4), 20, 18) + txt(445, 570, U.fts(), "d") + txt(483, 570, "AIR", "d") + flaps("airf", 540, 570, [16, 8, 16, 16], 20, 18) + txt(605, 570, "kg/m\u00B3", "d") + "</div>";
    // Landing (landing.js has the other makers' screens): the same boards for height and descent rate, a pixel ship on the screen.
    h += '<div class="dk-land">' + txt(147, 570, "STATUS") + flaps("lst", 424, 570, same(19, 20), 24, 19) + txt(152, 621, "HEIGHT") + txt(152, 638, U.TOGO().split(" ")[0] + " AGL") + flaps("lht", 274, 630, same(22, 7), 40, 32) +
      txt(397, 621, "DESCENT") + txt(397, 638, "RATE") + flaps("lvs", 513, 630, same(24, 5), 40, 32) + txt(606, 632, U.fts(), "dk-ju") + "</div>";
    // Quantum travel: a flap board for the destination in place of the strip above, big flaps for time and distance in place of the lamps.
    h += '<div class="dk-jump">' + txt(143, 570, "DEST") + flaps("jdest", 424, 570, same(19, 20), 24, 19) + txt(152, 621, "TIME TO") + txt(152, 638, "ARRIVAL") + flaps("jeta", 274, 630, same(22, 7), 40, 32) +
      txt(397, 621, "DISTANCE") + txt(397, 638, "TO GO") + flaps("jdist", 513, 630, same(24, 5), 40, 32) + txt(606, 632, "", "dk-ju", "junit") + "</div>";
    LAMPS.forEach(function (k, i) { h += '<b class="dk-l" data-k="l_' + k + '" style="' + at(122 + (i % 4) * 101, 604 + (i >> 2) * 28, 95, 25) + '">' + LAMP_TEXT[i] + "</b>"; });
    return h + '<b class="dk-mode" data-k="mode" style="' + at(528, 604, 100, 53) + '"><small>MODE</small><span data-k="modet"></span></b></div>';
  }

  // ---- Live part ----
  var glide = CK.glide, aim = CK.aim, step = CK.step; // values that glide between readings (cockpit.js)

  var FLIP_MS = 250; // a counter changes at most this often, so its flaps can be read
  // el: the element html() was put in. Returns {update(d)}; d = {ship, shape, note, clock, rates: {fuel, qfuel}, ind(flag), trend(pct, rate), qt(layer), hideShields}
  function create(el) {
    var K = {}, g = { spd: glide(), alt: glide(), bst: glide(), g: glide(), fuel: glide(), qfuel: glide(), land: glide() }, flap = {}, was = {}, raf = 0, agl = null, map = null, mapFor = null;
    [].forEach.call(el.querySelectorAll("[data-k]"), function (e) { K[e.getAttribute("data-k")] = e; });
    // Only touch the page when something changed.
    function set(key, v, fn) { if (was[key] !== v) { was[key] = v; fn(v); } }
    function text(k, v) { set("t:" + k, v, function () { K[k].textContent = v; }); }
    function attr(k, a, v) { set(a + ":" + k, v, function () { K[k].setAttribute(a, v); }); }
    function cls(k, base, v) { set("c:" + k, v, function () { K[k].setAttribute("class", base + (v ? " " + v : "")); }); }

    function drawDrum(k, v, zeros) {
      var d = K[k], kids = d.children;
      if (v === null) return;
      text(k + "z", zeros); cls(k + "z", "dk-z", zeros.length > 1 ? "s" : "");
      [false, true].forEach(function (half) {
        drumItems(v, half).forEach(function (it, i) {
          var e = kids[i + (half ? 9 : 0)];
          e.style.transform = "translateY(" + -it.y + "px) scaleY(" + it.s + ")";
          if (!half) {
            var s = it.k < 0 && k === "spd" ? "" : String(it.k);
            if (e.textContent !== s) { e.textContent = s; e.className = "n" + (s.length > 3 ? " l4" : s.length > 2 ? " l3" : ""); }
          }
        });
      });
    }
    function flip(k, now) {
      var F = flap[k]; if (!F || F.want === F.shown) return false;
      if (now - F.t < FLIP_MS) return true;
      var first = F.shown === null, old = F.shown, want = F.want, cells = K[k].children;
      F.t = now; F.shown = want;
      for (var i = 0; i < cells.length; i++) {
        if (!first && old[i] === want[i]) continue;
        fold(cells[i].children, first ? null : old[i], want[i]);
      }
      return false;
    }
    // One flap: the new top is behind, the old top half falls, then the new bottom half drops over the old one.
    function fold(p, from, to) {
      p[0].firstChild.textContent = to;
      if (from === null || !p[2].animate) { p[1].firstChild.textContent = to; return; }
      p[1].firstChild.textContent = from; p[2].firstChild.textContent = from; p[3].firstChild.textContent = to;
      p[2].animate([{ opacity: 1, transform: "scaleY(1)" }, { opacity: 1, transform: "scaleY(0)" }], { duration: 80, easing: "ease-in" });
      p[3].animate([{ opacity: 1, transform: "scaleY(0)" }, { opacity: 1, transform: "scaleY(1)" }], { delay: 80, duration: 90, easing: "ease-out" })
        .onfinish = function () { p[1].firstChild.textContent = to; };
    }
    function counter(k, s, now) { if (!flap[k]) flap[k] = { shown: null, want: s, t: -1e9 }; flap[k].want = s; }

    function frame() {
      raf = 0; if (!el.isConnected || !el.contains(K.spd)) return;
      var now = performance.now(), busy = false, k;
      for (k in g) if (step(g[k], now)) busy = true;
      drawDrum("spd", num(g.spd.val) ? Math.abs(g.spd.val) / 10 : null, "0");
      if (num(g.alt.val)) { var u = altUnit(g.alt.val, agl); drawDrum("alt", g.alt.val / u, u === 100 ? "00" : "000"); }
      attr("bst", "transform", "rotate(" + f1(dialAngle((g.bst.val || 0) / 100)) + ")");
      attr("g", "transform", "rotate(" + f1(dialAngle((g.g.val || 0) / G.G_MAX)) + ")");
      attr("fuel", "transform", "translate(" + meterX(g.fuel.val || 0) + ")");
      attr("qfuel", "transform", "translate(" + meterX(g.qfuel.val || 0) + ")");
      if (num(g.land.val)) { var ly = landY(g.land.val); attr("lsh", "transform", "translate(0 " + ly + ")"); attr("lbm", "transform", "translate(0 " + (ly + 58) + ")"); attr("lar", "transform", "translate(78 " + f1(G0 - LG.part(g.land.val, LG.ent("drake")) * LSPAN) + ")"); }
      for (k in flap) if (flip(k, now)) busy = true;
      if (busy) raf = requestAnimationFrame(frame);
    }

    function fuelText(k, name, short, p, rate, trend) {
      var f = trend && num(p) && num(rate) && rate >= 0.5 ? trend(p, rate) : null; // being refuelled
      text(k + "n", f ? short : name);
      text(k + "t", f ? f + "  " + Math.round(p) + "%" : num(p) ? Math.round(clamp(p, 0, 100)) + "%" : "--");
      cls(k + "t", "pc", num(p) && p < 20 ? "low" : f ? "fill" : "");
    }

    // The jump, on flaps: "01:20" or "1:02:03", "16.9", "EVERUS HARBOR".
    function jump(j, now) {
      var x = QM.dist(j.dist); text("junit", x[1]);
      counter("jeta", etaText(j.eta), now); counter("jdist", num(j.dist) ? right(x[0], 5) : dashes(5), now); counter("jdest", destText(j.dest), now);
    }

    // The landing, on flaps: "LANDING  GEAR DOWN", height, descent rate ("+3" when climbing).
    function landing(l, now) {
      var ft = l.landed ? 0 : l.ft || 0, v = num(l.vs) ? Math.round(U.h(l.vs)) : null;
      counter("lst", landText(l), now); counter("lht", right(String(Math.round(U.h(ft))), 7), now); counter("lvs", v === null ? dashes(5) : right((v > 0 ? "+" : "") + Math.abs(v), 5), now);
      attr("lc", "class", ["", "near", "low", ""][LG.stage(ft, l.landed)]); aim(g.land, ft, now);
    }

    function update(d) {
      var s = d.ship, now = performance.now(), hasAlt = num(s.altitude), b = s.boost || {}, gm = s.g || {};
      agl = num(s.radarAlt) ? s.radarAlt * U.k() : null;
      aim(g.spd, U.spd(s.speed), now); aim(g.alt, hasAlt ? s.altitude * U.k() : null, now);
      aim(g.bst, b.reserves, now); aim(g.g, num(gm.current) ? Math.abs(gm.current) : null, now); aim(g.fuel, s.fuel, now); aim(g.qfuel, s.qfuel, now);
      // Counters
      counter("spdf", speedText(U.spd(s.speed)), now); counter("altf", feetText(s.altitude), now);
      counter("aglf", hasAlt ? feetText(s.radarAlt) : dashes(5), now); counter("vsf", hasAlt ? vsText(s.vsi) : dashes(4), now); counter("airf", hasAlt ? airText(s.density) : "-.--", now);
      counter("bstf", pctText(b.reserves), now); counter("gf", gText(gm.current), now);
      var vs = hasAlt && num(s.vsi) ? s.vsi : 0; text("vsa", vs > 0.15 ? "\u25B2" : vs < -0.15 ? "\u25BC" : "");
      // Height warning colours: yellow, amber, red as the ground gets closer.
      var z = hasAlt ? G.altZone(num(s.radarAlt) ? s.radarAlt : s.altitude) : "hi"; z = z === "hi" ? "" : z;
      cls("spd", "dk-drum", num(s.speed) ? "" : "off");
      cls("alt", "dk-drum", (hasAlt ? "" : "off ") + z); cls("altf", "dk-fl", z); cls("aglf", "dk-fl", z);
      if (!hasAlt && !was.altInit) { drawDrum("alt", 0, "000"); } was.altInit = 1;
      // Dials
      cls("bstf", "dk-fl", b.critical ? "crit" : num(b.reserves) && b.reserves < 20 ? "hot" : ""); cls("bstn", "dk-dn", b.critical ? "crit" : b.engaged ? "on" : "");
      var gz = num(gm.current) ? G.gZone(gm.current) : "ok"; cls("gf", "dk-fl", gz === "bad" ? "hot" : gz === "warn" ? "amb" : "");
      set("pk", num(gm.peak) ? f1(dialAngle(Math.abs(gm.peak) / G.G_MAX)) : null, function (a) { K.gp.style.display = a === null ? "none" : ""; if (a !== null) K.gp.setAttribute("transform", "rotate(" + a + ")"); });
      // Fuel
      var r = d.rates || {}; fuelText("fuel", "HYDROGEN", "H\u2082", s.fuel, r.fuel, d.trend); fuelText("qfuel", "QUANTUM", "QT", s.qfuel, r.qfuel, d.trend);
      // Ship
      var shape = d.shape || G.FALLBACK;
      if (mapFor !== shape.d) { mapFor = shape.d; map = raster(shape); attr("hull0", "d", map.path); attr("hull1", "d", map.path); }
      var hull = num(s.hull) ? clamp(s.hull, 0, 100) : null, lv = hull === null ? "" : G.level(hull);
      attr("cut", "y", litFrom(map, hull) * CELL); cls("hull1", "h", lv);
      text("hullt", hull === null ? "--" : Math.round(hull) + "%"); cls("hullt", "", lv); text("note", d.note || (hull === null ? "No hull data" : ""));
      var sh = s.shields, any = G.hasFace(sh);
      ["front", "right", "back", "left"].forEach(function (f) {
        var v = sh && num(sh[f]) ? clamp(Math.round(sh[f]), 0, 100) : null, show = !d.hideShields && !(any && v === null);
        set("s:" + f, show ? v === null ? 0 : v : -1, function (n) {
          var p = n < 0 ? ["", ""] : shieldPaths(f, n);
          K["on_" + f].setAttribute("d", p[0]); K["off_" + f].setAttribute("d", p[1]); K["on_" + f].setAttribute("class", "s " + (n < 0 ? "" : G.level(n)));
        });
      });
      set("gear", (s.gear || "") + shape.d.length, function () {
        var down = s.gear === "deployed", move = s.gear === "deploying" || s.gear === "retracting", h = "", bx = shape.box;
        if (down || move) [[0.5, 0.2], [0.3, 0.7], [0.7, 0.7]].forEach(function (p) {
          var X = Math.round((bx.x + bx.w * p[0] - 200) * SHIP / 370 + N / 2 - 1) * CELL, Y = Math.round((bx.y + bx.h * p[1] - 200) * SHIP / 370 + N / 2 - 1.5) * CELL;
          h += '<path d="M' + X + " " + Y + 'h8v12h-8z"/>';
        });
        K.gear.innerHTML = h; K.gear.setAttribute("class", "gear" + (move ? " move" : ""));
      });
      if (d.landing) landing(d.landing, now); else g.land.val = g.land.to = null;
      set("ld", !!d.landing, function (on) { el.firstChild.classList.toggle("dk-ld", on); });
      if (d.traveling && d.jump) jump(d.jump, now);
      set("qt", !!d.traveling, function (on) { el.firstChild.classList.toggle("dk-go", on); K.qfar.innerHTML = on ? d.qt("far") : ""; K.qnear.innerHTML = on ? d.qt("near") : ""; });
      // Lamps
      var fl = s.ifcs || {}, m = s.master || {}, mm = { nav: "NAV", scm: "SCM", stealth: "STLH" }[m.mode];
      LAMPS.forEach(function (k, i) {
        var st = d.ind(fl[k]), dc = k === "coupled" && st === "off";
        if (!i) text("l_" + k, dc ? "DCPL" : "CPLD");
        cls("l_" + k, "dk-l", dc ? "warn" : st);
      });
      text("modet", mm || "--"); cls("mode", "dk-mode", mm ? m.spooled ? "" : "spool" : "none");
      // Clock: rebuilt only when the number of digits changes.
      var c = d.clock || "";
      if (c) {
        set("clocklen", c.length, function () {
          K.clockbox.innerHTML = flaps("clock", 0, 0, c.split("").map(function (x) { return x === ":" ? 8 : 17; }), 26, 22);
          K.clock = K.clockbox.firstChild; K.clock.style.left = K.clock.style.top = "auto"; delete flap.clock;
        });
        counter("clock", c, now);
      }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    return { update: update };
  }

  return { html: html, create: create, speedText: speedText, feetText: feetText, vsText: vsText, pctText: pctText, gText: gText, airText: airText, etaText: etaText, destText: destText, landText: landText, landY: landY, altUnit: altUnit,
    drumItems: drumItems, raster: raster, litFrom: litFrom, shieldPaths: shieldPaths, dialAngle: dialAngle, meterX: meterX, glide: glide, aim: aim, step: step, LAMPS: LAMPS };
});
