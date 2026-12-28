/* Scanning page (user 2026-12-20): shown automatically while the seat's operator mode is scanning, with its own
   button set (SCANNING in core.js). The stream has no scan readings: no targets, contacts, signatures, scan focus
   level or scan results. The game's only scanning actions are scan (v_scanning_trigger_scan), scan focus up / down
   (v_inc / v_dec_scan_focus_level), ping (v_invoke_ping) and hail (v_target_hail). So the page gathers the live data
   that matters while scanning:
     - Sensors: sensor power (vehicle.state.power.sensors), the RADR annunciator, night vision
       (flight.settings.flight_light_amplification)
     - Threats: lamps PROX MISL HIT SHLD RADR QDRV, and the countermeasures left (decoy flares, noise chaff)
     - Flight: speed, heading, master mode (NAV / SCM), quantum drive state
     - Hull and shields
   Builds markup as text, so the tests can check it. Loaded in the renderer as window.MFDScanning.
   deps = {lamp}: the shared lamp from systems.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDScanning = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  var LAMPS = [["prox", "PROX"], ["misl", "MISL"], ["hit", "HIT"], ["shld", "SHLD"], ["radr", "RADR"], ["qdrv", "QDRV"]];
  var QT = { off: "Off", idle: "Ready", aligning: "Aligning", traveling: "Traveling", cooldown: "Cooldown" };
  function num(v) { return typeof v === "number" && isFinite(v); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }
  function lvl(p) { return p < 25 ? "bad" : p < 50 ? "warn" : ""; }
  function stat(label, html, cls) { return '<div class="mn-s' + (cls ? " " + cls : "") + '"><span>' + label + "</span><b>" + html + "</b></div>"; }
  function bar(label, p) {
    var ok = num(p), v = ok ? Math.max(0, Math.min(100, p)) : 0;
    return '<div class="row"><span class="k">' + label + '</span><div class="bar ' + (ok ? lvl(v) : "") + '"><i style="width:' + v + '%"></i></div><span class="v">' + (ok ? Math.round(v) + "%" : "--") + "</span></div>";
  }
  function shieldLevel(sh) {
    if (!sh) return null;
    var v = ["front", "back", "left", "right"].map(function (k) { return sh[k]; }).filter(num);
    return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
  }

  // Sensor power: true / false / null (unknown). From the power frame, else the Systems button state.
  function sensorsOn(ship, sys) {
    var p = ship && ship.power;
    if (p && typeof p.sensors === "boolean") return p.sensors;
    if (sys && (sys.radar === 0 || sys.radar === 1)) return !!sys.radar;
    return null;
  }
  // The sensors' state in one word, for the big readout: Online, Offline, Fault (RADR minor or major), or "--".
  function sensorState(on, radr) {
    if (on === false) return { t: "Offline", c: "off" };
    if (/^major/.test(radr || "")) return { t: "Fault", c: "bad" };
    if (/^minor/.test(radr || "")) return { t: "Degraded", c: "warn" };
    if (on === true) return { t: "Online", c: "ok" };
    return { t: "--", c: "none" };
  }
  function onOff(v) { return v === true || v === 1 ? '<span class="sc-on">On</span>' : v === false || v === 0 ? '<span class="sc-off">Off</span>' : "--"; }
  function count(v) { return num(v) ? '<span class="' + (v <= 0 ? "rf-bad" : v < 5 ? "rf-warn" : "") + '">' + Math.round(v) + "</span>" : "--"; }

  // Banner badge: a radar sweep (a wedge turning inside two rings). The sweep is decoration only: it shows the mode,
  // not a scan in progress (the stream has no scan state). The page is redrawn about 20 times a second, so the turn
  // takes its start from the clock (a negative animation delay) instead of restarting on every redraw.
  var SWEEP = '<svg class="mn-pick sc-sweep" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" stroke-width="2.5"/>' +
    '<circle cx="16" cy="16" r="6" stroke-width="2"/><g class="sc-arm" style="animation-delay:-{D}s"><path d="M16 16L16 4A12 12 0 0 1 26.4 10Z" fill="currentColor" stroke-width="0" opacity=".55"/>' +
    '<path d="M16 16L16 4" stroke-width="2.5"/></g><circle cx="16" cy="16" r="2" fill="currentColor" stroke-width="0"/></svg>';
  function banner(now) {
    var d = ((num(now) ? now : Date.now()) % 4000) / 1000;
    return '<div class="mn-banner"><span class="mn-badge">' + SWEEP.replace("{D}", d.toFixed(2)) + '</span><b class="mn-bt">Scanning</b><span class="mn-bs">Sensor operations</span><i class="mn-haz"></i></div>';
  }

  // ship = S.ship; sys = S.sys (button states: nv, radar); wpn = S.wpn (countermeasures); deps = {lamp};
  // now = clock in ms (for the badge sweep; Date.now() if left out).
  function page(ship, sys, wpn, deps, now) {
    ship = ship || {}; sys = sys || {}; deps = deps || {};
    var ann = ship.ann || {}, on = sensorsOn(ship, sys), st = sensorState(on, ann.radr);
    var hull = num(ship.hull) ? Math.max(0, Math.min(100, ship.hull)) : null, sh = shieldLevel(ship.shields);
    var cm = (wpn && wpn.cm) || {}, mm = ship.master && ship.master.mode ? String(ship.master.mode).toUpperCase() : "--";
    var qs = ship.qt && ship.qt.state, v = U.spd(ship.speed), spd = num(v) ? (Math.abs(v) < 100 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))) + unit(U.mph()) : "--";
    var html = banner(now) +
      '<div class="sc-row">' +
        '<div class="box sc-sen"><h2>Sensors</h2><div class="sc-big sc-' + st.c + '">' + st.t + "</div>" +
          stat("Power", onOff(on)) + stat("Night vision", onOff(num(sys.nv) ? sys.nv : null)) + "</div>" +
        '<div class="box sc-thr"><h2>Threats</h2>' +
          (deps.lamp ? '<div class="mn-lamps sc-lamps">' + LAMPS.map(function (a) { return deps.lamp(a[1], ann[a[0]]); }).join("") + "</div>" : "") +
          stat("Decoys", count(cm.decoy)) + stat("Noise", count(cm.noise)) + "</div>" +
      "</div>" +
      '<div class="sc-row">' +
        '<div class="box sc-flt"><h2>Flight</h2><div class="rf-spd">' + spd + "</div>" +
          stat("Heading", num(ship.heading) ? Math.round(ship.heading) % 360 + "\u00B0" : "--") + stat("Mode", mm) +
          stat("Quantum", QT[qs] || "--") + "</div>" +
        '<div class="box sc-ves"><h2>Vessel</h2><div class="mn-big sc-hull ' + (hull === null ? "none" : lvl(hull)) + '">' + (hull === null ? "--" : Math.round(hull) + unit("%")) + "</div>" +
          bar("Shields", sh) + "</div>" +
      "</div>";
    return { sub: "Scanning mode", g: "auto 1fr 1fr", html: html };
  }

  return { page: page, sensorsOn: sensorsOn, sensorState: sensorState, LAMPS: LAMPS };
});
