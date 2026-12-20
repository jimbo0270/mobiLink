/* CrimeStat badge, bottom-right corner of the safe area on every page (user 2026-12-20), opposite the clock.
   Background: the user's CrimeStat emblem (crimestat_icon.svg: wings, arcs and a centre disc), drawn in one colour by level:
     0 = green with a check mark knocked out of the disc
     1 = yellow, 2 = amber, 3 = between amber and red, 4 = red: the number knocked out of the disc (reverse type)
     5 = red, with an extra ring around the whole emblem
   Fixed colours (not the ship theme). Input: actor.state.crime_stat (0 to 5); null = no actor frame, no badge.
   Builds markup as text, so the tests can check it. Loaded in the renderer as window.MFDCrime, by the tests with require(). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDCrime = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var COLORS = ["#6fe0a0", "#e8dc4a", "#f2b441", "#f8803f", "#ff4a3d", "#ff4a3d"];
  // The emblem's shapes, from crimestat_icon.svg (viewBox 0 0 57.853 50.958), without the centre disc.
  var LOGO = [
    "M8.015,21.158l-4-1.6l-3.8,3.6l8,3.3c-0.2-1.1-0.3-2.3-0.3-3.4C7.915,22.458,8.015,21.758,8.015,21.158z",
    "M57.615,23.058l-3.1-3.6l-4.3,1.7c0.1,0.6,0.1,1.3,0.1,1.9c0,1.1-0.1,2.2-0.3,3.3C52.415,25.358,57.615,23.058,57.615,23.058z",
    "M41.215,40.458c-5.7,7.6-12.4,10.2-12.4,10.2s-7.4-2.9-13.3-11.4c1.1,0.9,2.3,1.7,3.5,2.4c3,1.6,6.5,2.6,10.1,2.6c3.2,0,6.2-0.7,8.9-1.9C39.115,41.858,40.215,41.158,41.215,40.458z",
    "M57.015,11.358l-2.6,7l-4.3,1.7c-0.2-1.1-0.4-2.2-0.7-3.3c-0.2-0.7-0.5-1.5-0.8-2.2l-0.3-0.6c-3.3-6.9-10.3-11.8-18.4-12.1c-0.2,0-0.5,0-0.7,0s-0.5,0-0.7,0c-8.6,0.3-15.8,5.7-18.9,13.2c0,0.1-0.1,0.2-0.1,0.3c-0.4,1.1-0.8,2.2-1,3.4c-0.1,0.4-0.1,0.7-0.2,1.1l-4.2-1.7l-3.4-6.7l7.4,3c-0.2-4.3,0.1-7.3,0.1-7.3s2.2,0,5-2.3c2.7-2.2,3.5-4.4,3.5-4.4h24.3c0,0,0.8,2.2,3.5,4.4s5,2.3,5,2.3s0.2,2.9,0.1,7.1L57.015,11.358z",
    "M17.615,8.258l-0.4,0.3l1.2,1.2l0.3-0.2c6.1-4.7,14.6-4.7,20.7,0l0.3,0.2l1.2-1.2l-0.2-0.3C33.915,2.958,24.415,2.958,17.615,8.258z",
    "M15.715,33.458c-0.9-1.1-1.6-2.3-2.1-3.6c-0.2-0.4-0.4-0.9-0.5-1.3c-0.6-1.9-0.9-3.8-0.9-5.7c0-0.4,0-0.8,0.1-1.2c0.1-1.7,0.5-3.3,1.2-4.9c0.6-1.4,1.3-2.7,2.3-4l0.2-0.3l-1.3-1.3l-0.3,0.4c-1.1,1.4-2,2.9-2.6,4.5s-1.1,3.2-1.3,4.9c0,0.4-0.1,0.8-0.1,1.2c0,0.5,0,1,0,1.4c0,1.4,0.2,2.8,0.6,4.1c0.1,0.4,0.2,0.8,0.4,1.3c0.5,1.7,1.3,3.3,2.4,4.8c0.2,0.3,0.4,0.6,0.7,0.9l0.3,0.4l1.2-1.2L15.715,33.458z",
    "M47.915,22.058c0-0.3,0-0.7-0.1-1c0-0.2,0-0.4-0.1-0.6c-0.2-1.7-0.7-3.3-1.4-4.9c-0.6-1.4-1.4-2.7-2.4-4l-0.3-0.4l-1.2,1.2l0.2,0.3c0.8,1.1,1.5,2.2,2.1,3.4c0.8,1.8,1.3,3.7,1.4,5.6c0,0.4,0,0.7,0,1.1c0,1.9-0.3,3.9-0.9,5.7c-0.2,0.5-0.4,1-0.6,1.4c-0.5,1.2-1.2,2.4-2.1,3.5l-0.2,0.3l1,1l0.3,0.3l0.3-0.4c1.4-1.7,2.4-3.6,3-5.6c0.1-0.5,0.3-0.9,0.4-1.4C47.815,25.758,48.015,23.958,47.915,22.058z",
    "M40.715,37.858l0.4-0.3l-1.2-1.2l-0.3,0.2c-6.1,4.7-14.6,4.7-20.7,0l-0.3-0.2l-1.2,1.2l0.4,0.3C24.415,43.158,33.915,43.158,40.715,37.858z"
  ];
  var CX = 29.115, CY = 23.058, R = 15.4; // centre disc
  var RING_CX = 28.93, RING_CY = 25.5, RING_R = 31.5; // level 5 ring around the whole emblem

  // 0 to 5, or null when there is nothing to show.
  function level(v) { return typeof v === "number" && isFinite(v) ? Math.max(0, Math.min(5, Math.round(v))) : null; }
  function color(v) { var l = level(v); return l === null ? null : COLORS[l]; }

  function badge(v) {
    var l = level(v);
    if (l === null) return "";
    var c = COLORS[l];
    // Same frame for every level so the emblem doesn't change size when the ring appears.
    var h = '<svg class="cs-svg cs-' + l + '" viewBox="-5 -8.5 68 68" role="img" aria-label="CrimeStat ' + l + '" style="color:' + c + '">';
    // Knock-out mask: white keeps the disc, black cuts the mark out of it so the dark screen shows through.
    h += '<mask id="cs-ko" maskUnits="userSpaceOnUse" x="-5" y="-8.5" width="68" height="68"><rect x="-5" y="-8.5" width="68" height="68" fill="#fff"/>';
    if (l === 0) h += '<path d="M21.6 23.6l5.3 5.4l10.4-11.2" fill="none" stroke="#000" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>';
    else h += '<text class="cs-n" x="' + CX + '" y="' + (CY + 9.4) + '" fill="#000">' + l + "</text>";
    h += "</mask>";
    h += '<g fill="currentColor">' + LOGO.map(function (d) { return '<path d="' + d + '"/>'; }).join("") +
      '<circle cx="' + CX + '" cy="' + CY + '" r="' + R + '" mask="url(#cs-ko)"/></g>';
    if (l === 5) h += '<circle class="cs-ring" cx="' + RING_CX + '" cy="' + RING_CY + '" r="' + RING_R + '" fill="none" stroke="currentColor" stroke-width="2.6"/>';
    return h + "</svg>";
  }

  return { badge: badge, level: level, color: color, COLORS: COLORS };
});
