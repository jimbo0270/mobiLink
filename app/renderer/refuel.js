/* Refuel page (user 2026-12-20): shown automatically while the seat's operator mode is refuel (the refuelling boom,
   e.g. Starfarer). The game has no refuel actions (only v_set_refuel_mode) and the stream has no fuel-transfer data
   (no target, boom state or flow), so the page is built from what is sent:
     - Hydrogen and quantum fuel tanks, large, with a fill / drain rate worked out from the readings over the last
       20 s (createRate) and the time until full or empty
     - Station keeping: speed to 0.1 m/s, vertical speed, heading
     - Hull, shields, and the warning lamps PWR THR COOL SHLD HIT PROX
   The ship's normal buttons stay on this page. Builds markup as text, so the tests can check it.
   Loaded in the renderer as window.MFDRefuel. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDRefuel = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  var JUMP = 5, WINDOW_MS = 20000, MIN_SPAN_MS = 3000, STEADY = 0.05; // %/min below this counts as steady
  var LAMPS = [["pwr", "PWR"], ["thr", "THR"], ["cool", "COOL"], ["shld", "SHLD"], ["hit", "HIT"], ["prox", "PROX"]];
  function num(v) { return typeof v === "number" && isFinite(v); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }

  // Rate of change of a percent reading, in % per minute, from the samples of the last 20 s (first and last sample).
  // null until 3 s of readings have been seen. A missing reading clears the history, and so does a sudden jump of
  // more than JUMP % from one reading to the next (another ship, a refill at a pad): real transfer is gradual.
  function createRate(windowMs) {
    var w = windowMs || WINDOW_MS, s = [];
    return {
      push: function (t, v) {
        if (!num(v)) { s = []; return; }
        if (s.length && Math.abs(v - s[s.length - 1][1]) > JUMP) s = [];
        s.push([t, v]);
        while (s.length > 2 && t - s[0][0] > w) s.shift();
      },
      rate: function () {
        if (s.length < 2) return null;
        var a = s[0], b = s[s.length - 1], span = b[0] - a[0];
        return span < MIN_SPAN_MS ? null : (b[1] - a[1]) / span * 60000;
      }
    };
  }

  // Time text: "12 s", "4:05", "1:02:03".
  function dur(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + " s";
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, ss = ("0" + sec % 60).slice(-2);
    return h ? h + ":" + ("0" + m).slice(-2) + ":" + ss : m + ":" + ss;
  }
  // Trend of a tank: direction, rate text, and time to full or empty.
  function trend(pct, rate) {
    if (!num(pct)) return { dir: "none", rate: "--", eta: "" };
    if (!num(rate)) return { dir: "wait", rate: "Measuring", eta: "" };
    if (Math.abs(rate) < STEADY) return { dir: "steady", rate: "Steady", eta: "" };
    var up = rate > 0, left = up ? (100 - pct) / rate * 60 : pct / -rate * 60;
    return { dir: up ? "up" : "down", rate: (up ? "\u25B2 " : "\u25BC ") + Math.abs(rate).toFixed(Math.abs(rate) < 10 ? 1 : 0) + unit("%/min"),
      eta: (up ? "Full in " : "Empty in ") + dur(left) };
  }
  function lvl(p) { return p < 25 ? "bad" : p < 50 ? "warn" : ""; }

  // One tank: label, big percent, a vertical tank with a stepped fill, rate and time.
  function tank(label, pct, rate) {
    var ok = num(pct), v = ok ? Math.max(0, Math.min(100, pct)) : 0, tr = trend(pct, rate);
    return '<div class="box rf-tank rf-' + tr.dir + '"><h2>' + label + "</h2>" +
      '<div class="rf-body"><div class="rf-glass"><i class="rf-fill ' + (ok ? lvl(v) : "") + '" style="height:' + v + '%"></i>' +
      '<b class="rf-m" style="bottom:25%"></b><b class="rf-m" style="bottom:50%"></b><b class="rf-m" style="bottom:75%"></b></div>' +
      '<div class="rf-read"><div class="rf-pct ' + (ok ? lvl(v) : "none") + '">' + (ok ? Math.round(v) + unit("%") : "--") + "</div>" +
      '<div class="rf-rate">' + tr.rate + "</div>" + '<div class="rf-eta">' + (tr.eta || "&nbsp;") + "</div></div></div></div>";
  }

  var DROP = '<svg class="mn-pick" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4C12 10 8 14 8 19a8 8 0 0 0 16 0C24 14 20 10 16 4Z" fill="currentColor" stroke-width="0"/>' +
    '<path d="M12.5 19.5a3.5 3.5 0 0 0 3.5 3.5" stroke="#101216" stroke-width="2"/></svg>';
  function banner() {
    return '<div class="mn-banner"><span class="mn-badge">' + DROP + '</span><b class="mn-bt">Refuel</b><span class="mn-bs">Fuel transfer</span><i class="mn-haz"></i></div>';
  }
  function stat(label, html, cls) { return '<div class="mn-s' + (cls ? " " + cls : "") + '"><span>' + label + "</span><b>" + html + "</b></div>"; }
  function shieldLevel(sh) {
    if (!sh) return null;
    var v = ["front", "back", "left", "right"].map(function (k) { return sh[k]; }).filter(num);
    return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
  }

  // ship = S.ship; rates = {fuel, qfuel} in %/min (or null); deps = {lamp} from systems.js.
  function page(ship, rates, deps) {
    ship = ship || {}; rates = rates || {}; deps = deps || {};
    var hull = num(ship.hull) ? Math.round(Math.max(0, Math.min(100, ship.hull))) : null, sh = shieldLevel(ship.shields), ann = ship.ann || {};
    var vs = ship.vsi, dn = num(vs) && vs < -0.05;
    var vsTxt = num(vs) ? (vs > 0.05 ? "\u25B2 " : dn ? "\u25BC " : "") + Math.abs(vs * U.k()).toFixed(1) + unit(U.fts()) : "--";
    var v = U.spd(ship.speed), spd = num(v) ? (Math.abs(v) < 100 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))) + unit(U.mph()) : "--";
    var html = banner() +
      '<div class="rf-row">' + tank("Hydrogen", ship.fuel, rates.fuel) + tank("Quantum", ship.qfuel, rates.qfuel) + "</div>" +
      '<div class="rf-row2"><div class="box rf-sk"><h2>Station keeping</h2>' +
        '<div class="rf-spd">' + spd + "</div>" + stat("Vertical", '<span class="' + (dn ? "mn-dn" : "") + '">' + vsTxt + "</span>") +
        stat("Heading", num(ship.heading) ? Math.round(ship.heading) % 360 + "\u00B0" : "--") + "</div>" +
      '<div class="box rf-st"><h2>Vessel</h2>' + stat("Hull", hull === null ? "--" : '<span class="rf-' + lvl(hull) + '">' + hull + unit("%") + "</span>") +
        stat("Shields", num(sh) ? '<span class="rf-' + lvl(sh) + '">' + Math.round(sh) + unit("%") + "</span>" : "--") +
        (deps.lamp ? '<div class="mn-lamps rf-lamps">' + LAMPS.map(function (a) { return deps.lamp(a[1], ann[a[0]]); }).join("") + "</div>" : "") + "</div></div>";
    return { sub: "Refuel mode", g: "auto 1fr auto", html: html };
  }

  // Ship page, while being refuelled by another ship (user 2026-12-20): one row per tank that is clearly filling
  // ("Filling H2  ▲ 6.0 %/min  Full in 2:30"), shown in place of the Speed row. FILLING = at least 0.5 %/min, so
  // reading noise never shows it; normal flight only ever drains the tanks. "" when the tank isn't filling.
  var FILLING = 0.5;
  function fillRow(label, pct, rate) {
    if (!num(pct) || !num(rate) || rate < FILLING) return "";
    var tr = trend(pct, rate);
    return '<div class="row rf-fillrow"><span class="k">' + label + '</span><span class="rf-fr">' + tr.rate + '</span><span class="rf-fe">' + tr.eta.replace("Full in ", "Full ") + "</span></div>";
  }

  return { page: page, createRate: createRate, trend: trend, dur: dur, fillRow: fillRow, FILLING: FILLING, LAMPS: LAMPS };
});
