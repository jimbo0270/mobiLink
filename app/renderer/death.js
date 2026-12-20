/* Death screen (user 2026-12-19). Builds the markup as text (no DOM), so the tests can check it.
   Loaded in the renderer as window.MFDDeath, and by the tests with require().

   Shown over the whole panel (#death, styles .dx- in style.css) from the death event until the player respawns.
   Everything sits inside the safe area (x 25-775, y 5-750). Fixed colours, not the ship theme.
   Timeline (seconds after death; CSS animation delays, SMIL begin times, and TRANSFER for the percent counter):
     0     red flash, ghosted skull and crossbones in the background
     0.2   Rod of Asclepius
     0.5   "Fatal event detected" (blinks three times, then stays)
     1.0   "Source terminated", then the ECG trace draws in: two beats, then a flat line
     2.8   "Quantum-entangled link initiated", console line
     3.6   Source and Ibrahim Sphere nodes, entangled strands between them
     4.0   Echo packets travel to the sphere; transfer 0 -> 100% until 11.0; status lines
     11.2  "Echo received · Ibrahim Sphere", "Awaiting regeneration" (blinking) until respawn
   The markup is rebuilt for each death, so CSS and SMIL animations start again from 0. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDDeath = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Percent counter: starts and ends (ms after death), shown by the renderer with percentAt().
  var TRANSFER = { start: 4000, end: 11000 };

  function percentAt(ms) {
    if (!(ms > TRANSFER.start)) return 0;
    var t = Math.min(1, (ms - TRANSFER.start) / (TRANSFER.end - TRANSFER.start));
    return Math.round(100 * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)); // ease in and out
  }

  // Star of Life (user 2026-12-19, after the blue emblem in their reference picture): a blue six-armed star
  // (three bars at 0, 60 and 120 degrees) with a white border and a thin blue rim, and a white Rod of Asclepius
  // (staff and one coiled serpent, outlined in blue) in the middle.
  function rod() {
    var bars = [0, 60, 120].map(function (a) { return '<rect x="44" y="4" width="32" height="112" transform="rotate(' + a + ' 60 60)"/>'; }).join("");
    var snake = "M56 100 C45 96 47 88 60 86 C73 84 73 76 60 74 C47 72 47 64 60 62 C73 60 73 52 60 50 C47 48 47 40 60 38 C70 36 71 29 65 25";
    return '<svg class="dx-rod" viewBox="-4 -4 128 128" role="img" aria-label="Star of Life">' +
      '<g class="dx-star-rim">' + bars + '</g><g class="dx-star-edge">' + bars + '</g><g class="dx-star">' + bars + "</g>" +
      '<rect class="dx-staff" x="57.5" y="11" width="5" height="99" rx="2.5"/>' +
      '<path class="dx-snake-o" d="' + snake + '"/><path class="dx-snake" d="' + snake + '"/>' +
      '<ellipse class="dx-head" cx="65" cy="21.5" rx="4.6" ry="3.4" transform="rotate(-20 65 21.5)"/>' +
      "</svg>";
  }

  // Skull and crossbones, drawn solid and shown ghosted (low opacity). Eyes, nose and teeth are cut out with a mask.
  function skull() {
    var bone = function (x1, y1, x2, y2) {
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke-width="16" stroke-linecap="round"/>' +
        [[x1, y1], [x2, y2]].map(function (p) {
          var dx = p[0] < 100 ? -1 : 1, dy = p[1] < 150 ? -1 : 1;
          return '<circle cx="' + (p[0] + dx * 4) + '" cy="' + (p[1] - dy * 7) + '" r="10"/><circle cx="' + (p[0] - dx * 7) + '" cy="' + (p[1] + dy * 5) + '" r="10"/>';
        }).join("");
    };
    return '<svg class="dx-skull" viewBox="0 0 200 210" aria-hidden="true"><defs><mask id="dx-sk">' +
      '<rect width="200" height="210" fill="#fff"/>' +
      '<g fill="#000"><ellipse cx="78" cy="86" rx="15" ry="17"/><ellipse cx="122" cy="86" rx="15" ry="17"/>' +
      '<path d="M100 104 L91 122 H109 Z"/>' +
      '<rect x="82" y="134" width="3" height="16"/><rect x="93" y="134" width="3" height="16"/><rect x="104" y="134" width="3" height="16"/><rect x="115" y="134" width="3" height="16"/></g>' +
      '</mask></defs>' +
      '<g class="dx-bones" stroke="currentColor" fill="currentColor">' + bone(38, 132, 162, 196) + bone(162, 132, 38, 196) + "</g>" +
      '<g fill="currentColor" mask="url(#dx-sk)"><circle cx="100" cy="80" r="56"/><rect x="72" y="112" width="56" height="42" rx="12"/></g>' +
      "</svg>";
  }

  // ECG: two beats, then flat. Drawn in from the left (stroke-dashoffset).
  function ecg() {
    return '<svg class="dx-ecg" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="dx-ecg-grid" d="M0 30 H600"/>' +
      '<path class="dx-ecg-line" pathLength="100" d="M0 30 H70 L78 22 L84 30 H96 L104 6 L114 54 L122 30 H136 L146 24 L156 30 H220 L228 26 L234 30 H244 L250 16 L258 44 L264 30 H600"/>' +
      "</svg>";
  }

  // Ibrahim Sphere: a globe with meridians and an orbit ring, at (cx, cy).
  function sphere(cx, cy) {
    var t = "translate(" + cx + " " + cy + ")";
    return '<g class="dx-sphere" transform="' + t + '">' +
      '<circle class="dx-sph-glow" r="54"/>' +
      '<circle class="dx-sph" r="40"/>' +
      '<ellipse class="dx-sph-l" rx="14" ry="40"/><ellipse class="dx-sph-l" rx="28" ry="40"/>' +
      '<ellipse class="dx-sph-l" rx="40" ry="13"/><path class="dx-sph-l" d="M-40 0 H40"/>' +
      '<g transform="rotate(-22)"><ellipse class="dx-orb" rx="58" ry="17"/>' +
      '<circle class="dx-orb-dot" r="3"><animateMotion dur="4s" repeatCount="indefinite" path="M58 0 A58 17 0 1 1 -58 0 A58 17 0 1 1 58 0"/></circle></g>' +
      "</g>";
  }

  // Source node: a person in a ring, fading to red as the Echo leaves it.
  function source(cx, cy) {
    return '<g class="dx-src" transform="translate(' + cx + " " + cy + ')">' +
      '<circle class="dx-src-ring" r="36"/>' +
      '<circle class="dx-src-fig" cy="-11" r="10"/>' +
      '<path class="dx-src-fig" d="M-19 22 C-19 6 -10 1 0 1 C10 1 19 6 19 22 Z"/>' +
      "</g>";
  }

  // The link: two entangled strands (opposite sine waves) and packets of light travelling along them.
  function link() {
    var x0 = 130, x1 = 560, cy = 70, n = 8, w = (x1 - x0) / n, a = "", b = "";
    for (var i = 0; i < n; i++) {
      var s = x0 + i * w, h = (i % 2 ? -1 : 1) * 22;
      a += (i ? " " : "M" + s + " " + cy + " ") + "Q" + (s + w / 2) + " " + (cy - h) + " " + (s + w) + " " + cy;
      b += (i ? " " : "M" + s + " " + cy + " ") + "Q" + (s + w / 2) + " " + (cy + h) + " " + (s + w) + " " + cy;
    }
    var packets = "";
    for (var k = 0; k < 6; k++) {
      packets += '<circle class="dx-pk" r="' + (k % 2 ? 3.5 : 5) + '" opacity="0">' +
        '<animateMotion dur="1.4s" begin="' + (4 + k * 0.23).toFixed(2) + 's" end="11s" repeatCount="indefinite" path="' + (k % 2 ? b : a) + '"/>' +
        '<set attributeName="opacity" to="1" begin="' + (4 + k * 0.23).toFixed(2) + 's" end="11s"/></circle>';
    }
    return '<svg class="dx-link" viewBox="0 0 700 140" aria-hidden="true">' +
      source(68, cy) +
      '<path class="dx-strand" d="' + a + '"/><path class="dx-strand dx-strand2" d="' + b + '"/>' +
      packets + sphere(628, cy) +
      '<text class="dx-node" x="68" y="134">Source</text><text class="dx-node dx-node-r" x="628" y="134">Ibrahim Sphere</text>' +
      "</svg>";
  }

  // MicroTech / mobiLink branding (user 2026-12-19): the link mark, MicroTech logo and wordmark as on every page.
  var MARK = '<svg class="ml-mark" viewBox="-5.5 -5.5 101 91" aria-hidden="true"><g fill="none" stroke-width="9" stroke-dasharray="77.83 17" stroke-dashoffset="-22.5">' +
    '<path class="su-l1" d="M20 24h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/>' +
    '<path class="su-l2" d="M54 0h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/></g></svg>';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // opts: {link: "Live", "Demo" or "No link", version: app version}
  function html(opts) {
    opts = opts || {};
    return skull() +
      '<div class="dx-brand">' + MARK + '<div class="ml-brand"><img class="ml-mt" src="img/microtech.svg" alt="MicroTech"><div class="ml-wm">mobi<b>Link</b></div></div></div>' +
      '<div class="dx-top">' + rod() +
      '<div class="dx-cap">mobiLink biomonitor · Medical alert</div>' +
      '<div class="dx-fatal">Fatal event detected</div>' +
      '<div class="dx-term">Source terminated</div>' +
      '<div class="dx-vit"><span>HR 0</span>' + ecg() + "<span>Asystole</span></div></div>" +
      '<div class="dx-low">' +
      '<div class="dx-ql">Quantum-entangled link initiated</div>' +
      '<div class="dx-cmd">&gt; qlink --entangle --source ECHO --target IBRAHIM_SPHERE</div>' +
      link() +
      '<div class="dx-bar"><span class="dx-bk">Echo transfer</span><span class="dx-track"><i></i></span><b class="dx-pct">0%</b></div>' +
      '<ul class="dx-st"><li>Neural imprint<span>Captured</span></li><li>Entanglement lock<span>Stable</span></li><li>Echo integrity<span>100%</span></li></ul>' +
      '<div class="dx-done">Echo received · Ibrahim Sphere</div>' +
      '<div class="dx-wait">Awaiting regeneration</div>' +
      "</div>" +
      '<div class="dx-ft"><span>Medical telemetry — ' + esc(opts.link || "Live") + "</span><span>mobiLink OS v" + esc(opts.version || "") + "</span></div>";
  }

  return { html: html, percentAt: percentAt, TRANSFER: TRANSFER };
});
