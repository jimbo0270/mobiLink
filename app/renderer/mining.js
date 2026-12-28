/* Mining and Salvage pages (user 2026-12-20). page(ship, deps, kind): kind "mining" (default) or "salvage" changes
   only the banner; the live data is the same, because the stream has no salvage readings either (no beam, RMC,
   hull-scrape or modifier data). Mining page: shown automatically while the seat's operator mode is mining (actor.state.operator_mode),
   with its own button set (MINING in core.js). The stream has no mining readings at all: no rock data, laser power,
   instability or modules, and no mining head (checked live 2026-12-20 in a Gatac Hyun with an Arbor MH1: the weapons
   frame held only the pilot's guns). So the page gathers the live data that matters while mining:
     - Station keeping: speed to 0.1 m/s, vertical speed, height above the surface, heading
     - Hull and shields
     - G-meter (the shared gauge.js bar)
     - Fuel, quantum fuel, and the warning lamps that matter here: PWR, THR, COOL, SHLD, HIT, PROX
   Builds markup as text, so the tests can check it. Loaded in the renderer as window.MFDMining.
   deps = {gBar, lamp}: the shared helpers from gauge.js and systems.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDMining = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  var FT = 3.28084;
  var LAMPS = [["pwr", "PWR"], ["thr", "THR"], ["cool", "COOL"], ["shld", "SHLD"], ["hit", "HIT"], ["prox", "PROX"]];
  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function lvl(p) { return p < 25 ? "bad" : p < 50 ? "warn" : ""; }

  // Speed to one decimal below 100 m/s: fine control matters when holding position on a rock.
  function speed(v) { v = U.spd(v); return num(v) ? (Math.abs(v) < 100 ? Math.abs(v).toFixed(1) : String(Math.round(Math.abs(v)))) + unit(U.mph()) : "--"; }
  function vsi(v) {
    if (!num(v)) return "--";
    var f = v * U.k(), a = Math.abs(f);
    return (v > 0.05 ? "\u25B2 " : v < -0.05 ? "\u25BC " : "") + (a < 100 ? a.toFixed(1) : commas(a)) + unit(U.fts());
  }
  // Height above the surface: in space the game sends a meaningless huge number (seen live: over 10^12 ft),
  // so anything past the altitude gauge's top (1,000,000 ft) shows "--".
  function feet(m) { return num(m) && Math.abs(m * FT) <= 1e6 ? commas(m * U.k()) + unit(U.ft()) : "--"; }
  function heading(d) { return num(d) ? Math.round(d) % 360 + "\u00B0" : "--"; }

  function bar(label, p) {
    var ok = num(p), v = ok ? Math.max(0, Math.min(100, p)) : 0;
    return '<div class="row"><span class="k">' + label + '</span><div class="bar ' + (ok ? lvl(v) : "") + '"><i style="width:' + v + '%"></i></div><span class="v">' + (ok ? Math.round(v) + "%" : "--") + "</span></div>";
  }
  function stat(label, html, cls) { return '<div class="mn-s' + (cls ? " " + cls : "") + '"><span>' + label + "</span><b>" + html + "</b></div>"; }

  // Overall shield level: the mean of the faces the ship has.
  function shieldLevel(sh) {
    if (!sh) return null;
    var v = ["front", "back", "left", "right"].map(function (k) { return sh[k]; }).filter(num);
    return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
  }

  // Banner across the top (industrial look, user 2026-12-20): pickaxe badge, MINING in heavy condensed type,
  // and hazard stripes, so the mode is clear at a glance.
  var PICK = '<svg class="mn-pick" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 28L19 14" stroke-width="4"/>' +
    '<path d="M7 9Q16 2 26 7Q30 9 29 12Q24 8 18 9.5Q11 11 7 9Z" stroke-width="0" fill="currentColor"/><path d="M17.5 11.5l3 3" stroke-width="5"/></svg>';
  // Salvage: two chasing arrows (reclaim / recycle).
  var RECL = '<svg class="mn-pick" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 13A10 10 0 0 1 25 10" stroke-width="3.5"/>' +
    '<path d="M25 19A10 10 0 0 1 7 22" stroke-width="3.5"/><path d="M21 4l5 6l-7 2Z" fill="currentColor" stroke-width="0"/>' +
    '<path d="M11 28l-5 -6l7 -2Z" fill="currentColor" stroke-width="0"/></svg>';
  var BANNERS = { mining: ["Mining", "Operations", PICK], salvage: ["Salvage", "Reclamation", RECL] };
  function banner(kind) {
    var b = BANNERS[kind] || BANNERS.mining;
    return '<div class="mn-banner"><span class="mn-badge">' + b[2] + '</span><b class="mn-bt">' + b[0] + '</b><span class="mn-bs">' + b[1] + '</span><i class="mn-haz"></i></div>';
  }

  function page(ship, deps, kind) {
    ship = ship || {}; deps = deps || {};
    var hull = num(ship.hull) ? Math.max(0, Math.min(100, ship.hull)) : null, sh = shieldLevel(ship.shields), ann = ship.ann || {};
    var dn = num(ship.vsi) && ship.vsi < -0.05;
    var html = banner(kind) +
      '<div class="mn-row">' +
        '<div class="box mn-sk"><h2>Station keeping</h2>' +
          '<div class="mn-spd">' + speed(ship.speed) + "</div>" +
          stat("Vertical", '<span class="' + (dn ? "mn-dn" : "") + '">' + vsi(ship.vsi) + "</span>") +
          stat("Above surface", feet(ship.radarAlt)) + stat("Heading", heading(ship.heading)) + "</div>" +
        '<div class="box mn-hull"><h2>Hull</h2><div class="mn-big ' + (hull === null ? "none" : lvl(hull)) + '">' + (hull === null ? "--" : Math.round(hull) + unit("%")) + "</div>" +
          bar("Shields", sh) + "</div>" +
      "</div>" +
      (ship.g && num(ship.g.current) && deps.gBar ? '<div class="box gmbox">' + deps.gBar(ship.g) + "</div>" : "") +
      '<div class="box mn-fuel">' + bar("Fuel", ship.fuel) + bar("Quantum", ship.qfuel) +
        (deps.lamp ? '<div class="mn-lamps">' + LAMPS.map(function (a) { return deps.lamp(a[1], ann[a[0]]); }).join("") + "</div>" : "") + "</div>";
    var hasG = ship.g && num(ship.g.current) && deps.gBar;
    return { sub: (BANNERS[kind] || BANNERS.mining)[0] + " mode", g: "auto 1fr " + (hasG ? "auto " : "") + "auto", html: html };
  }

  return { page: page, feet: feet, speed: speed, vsi: vsi, shieldLevel: shieldLevel, LAMPS: LAMPS };
});
