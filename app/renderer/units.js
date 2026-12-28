/* Units (user 2026-12-28): AMPCD button 23 ("mfd:units" in config pad.extra) switches every page between imperial (feet, ft/s,
   mph, Fahrenheit; the default) and the game's own metric units (m, m/s, Celsius). The state keeps what the game sends; only
   the text on screen changes, so the landing displays and height warnings start at the same real heights either way.
   mfd.js remembers the choice between runs. No DOM, so the tests can check it. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDUnits = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var FT = 3.28084, MPH = 2.2369362920544, metric = false;
  function num(v) { return typeof v === "number" && isFinite(v); }
  return {
    metric: function () { return metric; },
    set: function (on) { metric = !!on; },
    k: function () { return metric ? 1 : FT; },                                     // what to multiply metres (or m/s climb) by
    h: function (ft) { return num(ft) && metric ? ft / FT : ft; },                  // a height already in feet, as shown
    spd: function (ms) { return num(ms) ? (metric ? ms : ms * MPH) : null; },       // vehicle speed
    ft: function () { return metric ? "m" : "ft"; }, FT: function () { return metric ? "M" : "FT"; },
    fts: function () { return metric ? "m/s" : "ft/s"; }, FTS: function () { return metric ? "M/S" : "FT/S"; },
    mph: function () { return metric ? "m/s" : "mph"; }, MPH: function () { return metric ? "M/S" : "MPH"; },
    TOGO: function () { return metric ? "M TO GROUND" : "FEET TO GROUND"; },
    // The number beside a mark on a height scale drawn in feet: 500 ft -> 150 m, "10K" -> "3K" (0.3 m to the foot; the marks
    // stay where they are, which puts them 1.6 % out, about a line's width).
    mark: function (v) {
      if (!metric) return v;
      var q = /^([\d.]+)([kKM]?)$/.exec(String(v)), n = q ? q[1] * (q[2] === "M" ? 1e6 : q[2] ? 1e3 : 1) * 0.3 : NaN;
      if (typeof v === "number") return Math.round(n);
      return n >= 1000 ? Math.round(n / 1000) + (q[2] === "k" ? "k" : "K") : String(Math.round(n));
    },
    temp: function (c) { return metric ? c : c * 9 / 5 + 32; }, deg: function () { return metric ? "\u00B0C" : "\u00B0F"; }
  };
});
