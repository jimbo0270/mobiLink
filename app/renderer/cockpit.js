/* Shared parts of the cockpit-style Ship pages (drake.js, anvil.js and later ones). Each of those pages is a module with
   html() (built once) and create(el) -> {update(d)}; mfd.js picks one by the theme's "cockpit" in config.json. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./gauge.js"));
  else root.MFDCockpit = factory(root.MFDGauge);
})(typeof self !== "undefined" ? self : this, function (G) {
  "use strict";
  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // A value that glides from one reading to the next. It takes as long as the gap between the last two readings, so
  // it looks smooth at 20 readings a second and at one a second (demo).
  function glide() { return { val: null, from: 0, to: null, t0: 0, dur: 0, last: 0 }; }
  function aim(g, v, now) {
    if (!num(v)) { g.val = g.to = null; return; }
    if (v === g.to) return;
    if (g.to === null) { g.val = g.to = v; g.dur = 0; g.last = now; return; }
    g.dur = clamp((now - g.last) * 1.05, 60, 1050); g.last = now; g.from = g.val; g.to = v; g.t0 = now;
  }
  // Moves the value on; true while it is still moving.
  function step(g, now) {
    if (g.to === null || g.val === g.to) return false;
    var p = g.dur ? (now - g.t0) / g.dur : 1;
    g.val = p >= 1 ? g.to : g.from + (g.to - g.from) * Math.max(0, p);
    return p < 1;
  }

  // The parts of a page marked data-k, with setters that only touch the page when something changed.
  function binder(el) {
    var K = {}, was = {};
    [].forEach.call(el.querySelectorAll("[data-k]"), function (e) { K[e.getAttribute("data-k")] = e; });
    function set(key, v, fn) { if (was[key] !== v) { was[key] = v; fn(v); } }
    return { K: K, set: set,
      text: function (k, v) { set("t:" + k, v, function () { K[k].textContent = v; }); },
      attr: function (k, a, v) { set(a + ":" + k, v, function () { K[k].setAttribute(a, v); }); },
      show: function (k, on) { set("d:" + k, !!on, function () { K[k].style.display = on ? "" : "none"; }); } };
  }

  // Landing: height above ground, for a ground-proximity display (user 2026-12-24; each manufacturer draws its own).
  // state: "none" (no reading, or space), "far", "near" (below 500 ft), "low" (below 50 ft), "landed".
  var NEAR = 500, LOW = 50;
  function ground(s) {
    var ft = num(s.altitude) && num(s.radarAlt) ? Math.max(0, s.radarAlt * G.FT) : null;
    if (ft !== null && ft >= 1e6) ft = null; // in space the game sends huge figures
    if (s.landed === true && (ft === null || ft < NEAR)) return { state: "landed", ft: ft };
    return { state: ft === null ? "none" : ft < LOW ? "low" : ft < NEAR ? "near" : "far", ft: ft };
  }

  return { num: num, clamp: clamp, glide: glide, aim: aim, step: step, binder: binder, ground: ground, NEAR: NEAR, LOW: LOW };
});
