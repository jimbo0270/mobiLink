/* Weapons page, built from the live weapons frame (rebuilt 2026-12-19: the old mockup showed a fake target, ammo and
   heat, none of which the game sends). Markup as text (no DOM) so the tests can check it.
   Loaded in the renderer as window.MFDWeapons, and by the tests with require().

   Input (src/adapter.js):
     wpn:  {preset, presetIndex, weapons: [{name, powered, ready, inPreset}], cm: {decoy, noise}, settings: {gimbalsLocked,
            staggered, precision, lagPips, singlePip, fadingPips, magnified, fallbackConv}}, or null (no weapon controls)
     sys.wpn: weapons power (1 / 0); ship.ann.wpn, ship.ann.misl: annunciators ("nominal", "minor_on", "major_flashing" ...)
   Not in the stream: ammo, heat, target. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDWeapons = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // Maker codes in item names. Unknown codes are shown as they are.
  var MAKERS = { AMRS: "Amon & Reese", GATS: "Gallenson", KLWE: "Klaus & Werner", KRIG: "Kruger", BEHR: "Behring", APAR: "Apocalypse Arms",
    KBAR: "KnightBridge", MXOX: "MaxOx", HRST: "Hurston", ESPR: "Esperia", TOAG: "Torral Aggregate", JOKR: "Joker", PRAR: "Preacher",
    NOVP: "Nova Pyrotechnica", FSKI: "FireStorm", VNCL: "Vanduul", AEGS: "Aegis", ANVL: "Anvil", DRAK: "Drake", RSI: "RSI", ORIG: "Origin", MISC: "MISC", CRUS: "Crusader" };
  // "AMRS_LaserCannon_S4_902136619805" -> {maker "Amon & Reese", name "Laser Cannon", size "S4"}.
  // Anything that doesn't look like an item code is shown as it is (CIG's docs show plain names like "CF-227 Badger Laser Repeater").
  function weaponName(raw) {
    raw = String(raw || "");
    if (!/_/.test(raw)) return { maker: "", name: raw || "Weapon", size: "" };
    var parts = raw.split("_").filter(function (p) { return p && !/^\d{5,}$/.test(p); });
    if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1])) parts.pop(); // instance number at the end
    var maker = "", size = "";
    if (parts.length > 1 && /^[A-Za-z]{3,4}$/.test(parts[0])) { var c = parts.shift().toUpperCase(); maker = MAKERS[c] || c; }
    parts = parts.filter(function (p) { if (/^S\d{1,2}$/i.test(p)) { size = p.toUpperCase(); return false; } return true; });
    var name = parts.map(function (p) { return p.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2"); }).join(" ");
    return { maker: maker, name: name || raw, size: size };
  }
  // Identical weapons are listed once with a count. Status: ready (every one ready), partial, not ready (powered,
  // can't fire), off (no power).
  function groups(list) {
    var out = [], by = {};
    (list || []).forEach(function (w) {
      var n = weaponName(w.name), key = n.maker + "|" + n.name + "|" + n.size + "|" + (w.inPreset ? 1 : 0);
      var g = by[key];
      if (!g) { g = by[key] = { maker: n.maker, name: n.name, size: n.size, inPreset: w.inPreset, count: 0, ready: 0, powered: 0 }; out.push(g); }
      g.count++; if (w.ready) g.ready++; if (w.powered) g.powered++;
    });
    out.forEach(function (g) { g.status = g.ready === g.count ? "ready" : g.ready ? "partial" : g.powered ? "notready" : "off"; });
    return out;
  }
  var STATUS = { ready: ["Ready", "w-ok"], partial: ["", "w-warn"], notready: ["Not ready", "w-warn"], off: ["Off", "w-off"] };

  // Annunciator lamp, as on the Systems page.
  function lamp(label, st) {
    st = String(st || "");
    var cls = /^major/.test(st) ? "lp-bad" : /^minor/.test(st) ? "lp-warn" : st === "off" ? "lp-off" : st === "nominal" ? "lp-nom" : "lp-none";
    return '<b class="lp ' + cls + (/flashing$/.test(st) ? " lp-flash" : "") + '">' + label + "</b>";
  }
  function chip(text, v) { return '<b class="fc i-' + (v === true ? "on" : v === false ? "off" : "none") + '">' + text + "</b>"; }

  // wpn = S.wpn, sys = S.sys, ship = S.ship. Returns {sub, g, html} like the other pages.
  function page(wpn, sys, ship) {
    sys = sys || {}; ship = ship || {};
    var ann = ship.ann || {}, pw = sys.wpn;
    var groupName = wpn ? (wpn.preset || (num(wpn.presetIndex) ? "Group " + (wpn.presetIndex + 1) : "--")) : "--";
    var head = '<div class="box wp-head"><div><h2>Fire group</h2><div class="wp-grp">' + esc(groupName) + "</div></div>" +
      '<div class="wp-lamps"><b class="nv-t ' + (pw === 1 ? "on" : pw === 0 ? "" : "none") + '">WPN POWER</b>' + lamp("WPN", ann.wpn) + lamp("MISL", ann.misl) + "</div></div>";

    var list = "";
    if (!wpn) list = '<div class="wp-none">No weapon controls in this seat</div>';
    else if (!wpn.weapons.length) list = '<div class="wp-none">No weapons fitted</div>';
    else groups(wpn.weapons).forEach(function (g) {
      var st = STATUS[g.status], word = g.status === "partial" ? g.ready + " of " + g.count + " ready" : st[0];
      list += '<div class="wp-row' + (g.inPreset ? "" : " out") + '"><span class="wp-n">' + (g.count > 1 ? '<i class="wp-c">' + g.count + "×</i>" : "") +
        esc(g.name) + (g.size ? ' <i class="wp-s">' + g.size + "</i>" : "") + (g.maker ? '<small>' + esc(g.maker) + (g.inPreset ? "" : " · not in group") + "</small>" : g.inPreset ? "" : "<small>not in group</small>") +
        '</span><b class="wp-st ' + st[1] + '">' + word + "</b></div>";
    });
    var weapons = '<div class="box wp-list"><h2>Weapons</h2>' + list + "</div>";

    var cm = (wpn && wpn.cm) || {}, set = (wpn && wpn.settings) || {};
    function cmv(v) { return num(v) ? Math.round(v) : "--"; }
    var bottom = '<div class="wp-row2"><div class="box"><h2>Countermeasures</h2><div class="wp-cm">' +
      '<div><span>Decoy</span><b class="' + (num(cm.decoy) && cm.decoy === 0 ? "w-warn" : "") + '">' + cmv(cm.decoy) + "</b></div>" +
      '<div><span>Noise</span><b class="' + (num(cm.noise) && cm.noise === 0 ? "w-warn" : "") + '">' + cmv(cm.noise) + "</b></div></div></div>" +
      '<div class="box"><h2>Settings</h2><div class="wp-set">' + chip("GIMBAL LOCK", set.gimbalsLocked) + chip("STAGGER", set.staggered) +
      chip("PRECISION", set.precision) + chip("LAG PIPS", set.lagPips) + chip("SINGLE PIP", set.singlePip) + chip("FADE PIPS", set.fadingPips) + "</div></div></div>";

    return { sub: wpn ? esc(groupName) : "No weapon controls", g: "auto 1fr auto", html: head + weapons + bottom };
  }

  return { page: page, weaponName: weaponName, groups: groups, lamp: lamp };
});
