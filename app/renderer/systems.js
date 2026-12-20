/* Systems page (was the Power mockup with fake pips; rebuilt 2026-12-19 around the live stream).
   Markup as text (no DOM) so the tests can check it. Loaded in the renderer as window.MFDSystems, and by the tests
   with require().

   Input (src/adapter.js):
     ship.power: {powerplants, engines, weapons, shield_generators, shield_emitters, coolers, life_support,
                  gravity_generators, sensors} each true / false (the stream has on/off only, no pip levels)
     ship.ann:   the ten annunciators ("nominal", "off", "minor_on", "minor_flashing", "major_on", "major_flashing")
     actor.vitals: health, oxygen, hydration, nutrition in percent */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDSystems = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) { return typeof v === "number" && isFinite(v); }
  var POWER = [["powerplants", "Power plant"], ["engines", "Engines"], ["weapons", "Weapons"],
    ["shield_generators", "Shield gen."], ["shield_emitters", "Shield emit."], ["coolers", "Coolers"],
    ["life_support", "Life support"], ["gravity_generators", "Gravity gen."], ["sensors", "Sensors"]];
  var ANN = [["pwr", "PWR"], ["wpn", "WPN"], ["thr", "THR"], ["shld", "SHLD"], ["cool", "COOL"],
    ["qdrv", "QDRV"], ["radr", "RADR"], ["prox", "PROX"], ["hit", "HIT"], ["misl", "MISL"]];

  // Annunciator lamp: nominal = dark with a green label, off = grey, minor = amber, major = red; flashing blinks.
  function lamp(label, st) {
    st = String(st || "");
    var cls = /^major/.test(st) ? "lp-bad" : /^minor/.test(st) ? "lp-warn" : st === "off" ? "lp-off" : st === "nominal" ? "lp-nom" : "lp-none";
    return '<b class="lp ' + cls + (/flashing$/.test(st) ? " lp-flash" : "") + '">' + label + "</b>";
  }
  function vital(label, v) {
    var p = num(v) ? Math.max(0, Math.min(100, v)) : null, l = p === null ? "none" : p < 25 ? "bad" : p < 50 ? "warn" : "ok";
    return '<div class="sy-v"><span>' + label + '</span><b class="sy-' + l + '">' + (p === null ? "--" : Math.round(p) + "%") + "</b>" +
      '<div class="bar ' + (l === "ok" || l === "none" ? "" : l) + '"><i style="width:' + (p === null ? 0 : Math.round(p)) + '%"></i></div></div>';
  }

  // ship = S.ship, actor = S.actor. Returns {sub, g, html} like the other pages.
  function page(ship, actor) {
    ship = ship || {}; actor = actor || {};
    var pw = ship.power || {}, ann = ship.ann || {}, v = actor.vitals || {};
    var on = 0, known = 0;
    var power = POWER.map(function (p) {
      var x = pw[p[0]];
      if (x === true || x === false) { known++; if (x) on++; }
      return '<b class="fc sy-p i-' + (x === true ? "on" : x === false ? "off" : "none") + '">' + p[1] + '<small>' + (x === true ? "ON" : x === false ? "OFF" : "--") + "</small></b>";
    }).join("");
    var warns = 0, lamps = ANN.map(function (a) { if (/^(minor|major)/.test(String(ann[a[0]] || ""))) warns++; return lamp(a[1], ann[a[0]]); }).join("");
    var html = '<div class="box"><h2>Power</h2><div class="sy-grid">' + power + "</div></div>" +
      '<div class="box"><h2>Annunciators</h2><div class="sy-ann">' + lamps + "</div></div>" +
      '<div class="box"><h2>Pilot</h2><div class="sy-vit">' + vital("Health", v.health) + vital("Oxygen", v.oxygen) +
      vital("Hydration", v.hydration) + vital("Nutrition", v.nutrition) + "</div></div>";
    var sub = known ? on + " of " + known + " systems on" + (warns ? " · " + warns + " caution" + (warns > 1 ? "s" : "") : "") : "No power data";
    return { sub: sub, g: "1fr auto auto", html: html };
  }

  return { page: page, lamp: lamp, POWER: POWER, ANN: ANN };
});
