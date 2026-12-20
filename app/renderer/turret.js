/* Turret page (user 2026-12-20): shown automatically while the seat's operator mode is turret, with its own button
   set (TURRET in core.js). The stream's turret frame holds only light_amplification: no aim direction, ammo, heat or
   target. So the page gathers what a gunner needs from the rest of the stream:
     - Turret guns: the weapons frame (assumed to hold the turret's guns while in a turret; to confirm live)
     - Night vision: turret.light_amplification; gimbals, staggered fire, pips: weapons.settings
     - Ship protection: hull, four shield faces round a crosshair, HIT / MISL lamps, decoys and noise
   Builds markup as text, so the tests can check it. Loaded in the renderer as window.MFDTurret.
   deps = {groups, lamp} from weapons.js / systems.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDTurret = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }
  function lvl(p) { return p < 25 ? "bad" : p < 50 ? "warn" : ""; }
  function stat(label, html) { return '<div class="mn-s"><span>' + label + "</span><b>" + html + "</b></div>"; }
  function onOff(v, on, off) { return v === true ? '<span class="sc-on">' + (on || "On") + "</span>" : v === false ? '<span class="sc-off">' + (off || "Off") + "</span>" : "--"; }

  // Shield faces as four arcs round a crosshair, hull % in the middle. Front at the top.
  function ring(ship) {
    var sh = ship.shields || {}, hull = num(ship.hull) ? Math.round(Math.max(0, Math.min(100, ship.hull))) : null;
    var R = 78, arcs = "";
    [["front", -90], ["right", 0], ["back", 90], ["left", 180]].forEach(function (f) {
      var v = sh[f[0]]; if (!num(v)) return;
      var a0 = (f[1] - 35) * Math.PI / 180, a1 = (f[1] + 35) * Math.PI / 180;
      var p = function (a) { return (100 + R * Math.cos(a)).toFixed(1) + " " + (100 + R * Math.sin(a)).toFixed(1); };
      var d = "M" + p(a0) + "A" + R + " " + R + " 0 0 1 " + p(a1);
      arcs += '<path class="tu-trk" d="' + d + '"/><path class="tu-arc ' + lvl(v) + '" d="' + d + '" style="opacity:' + (0.25 + 0.75 * Math.max(0, Math.min(100, v)) / 100).toFixed(2) + '"/>';
    });
    return '<svg class="tu-ring" viewBox="0 -4 200 204">' + arcs +
      '<g class="tu-x"><path d="M100 30v22M100 148v22M30 100h22M148 100h22"/><circle cx="100" cy="100" r="44"/></g>' +
      '<text x="100" y="108" class="tu-hull ' + (hull === null ? "" : lvl(hull)) + '">' + (hull === null ? "--" : hull + "%") + '</text>' +
      '<text x="100" y="128" class="tu-hk">HULL</text><text x="100" y="12" class="tu-f">FRONT</text></svg>';
  }

  var RETICLE = '<svg class="mn-pick" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" stroke-width="2.5"/>' +
    '<path d="M16 2v8M16 22v8M2 16h8M22 16h8" stroke-width="2.5"/><circle cx="16" cy="16" r="2" fill="currentColor" stroke-width="0"/></svg>';

  function page(ship, wpn, turret, deps) {
    ship = ship || {}; deps = deps || {}; turret = turret || {};
    var ann = ship.ann || {}, set = (wpn && wpn.settings) || {}, cm = (wpn && wpn.cm) || {};
    var list = "";
    if (!wpn || !wpn.weapons.length) list = '<div class="wp-none">No turret guns reported</div>';
    else deps.groups(wpn.weapons).forEach(function (g) {
      var word = g.status === "ready" ? "Ready" : g.status === "partial" ? g.ready + "/" + g.count : g.status === "off" ? "Off" : "Charging";
      list += '<div class="tu-gun"><span class="tu-gn">' + (g.count > 1 ? '<i class="wp-c">' + g.count + "×</i>" : "") + esc(g.name) + (g.size ? ' <i class="wp-s">' + g.size + "</i>" : "") +
        (g.maker ? "<small>" + esc(g.maker) + "</small>" : "") + "</span>" + '<b class="tu-st tu-' + g.status + '">' + word + "</b></div>";
    });
    var html =
      '<div class="mn-banner"><span class="mn-badge">' + RETICLE + '</span><b class="mn-bt">Turret</b><span class="mn-bs">Gunnery station</span><i class="mn-haz"></i></div>' +
      '<div class="tu-row">' +
        '<div class="box tu-guns"><h2>Guns</h2>' + list +
          '<div class="tu-set">' + stat("Gimbals", onOff(set.gimbalsLocked, "Locked", "Free")) + stat("Staggered", onOff(set.staggered)) +
          stat("Pips", set.lagPips === true ? "Lag" : set.lagPips === false ? "Lead" : "--") + stat("Night vision", onOff(turret.nv)) + "</div></div>" +
        '<div class="box tu-prot"><h2>Ship</h2>' + ring(ship) +
          '<div class="mn-lamps tu-lamps">' + deps.lamp("HIT", ann.hit) + deps.lamp("MISL", ann.misl) + deps.lamp("SHLD", ann.shld) + "</div>" +
          stat("Decoys", num(cm.decoy) ? Math.round(cm.decoy) : "--") + stat("Noise", num(cm.noise) ? Math.round(cm.noise) : "--") + "</div>" +
      "</div>";
    return { sub: "Turret mode", g: "auto 1fr", html: html };
  }
  return { page: page, ring: ring };
});
