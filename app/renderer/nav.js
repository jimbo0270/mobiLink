/* Navigation page, built from the live stream (rebuilt 2026-12-19: the old mockup page showed demo values only).
   Builds the page markup as text (no DOM), so the tests can check it. Loaded in the renderer as window.MFDNav,
   and by the tests with require().

   Input (all filled by src/adapter.js; any value can be missing and is drawn as "--"):
     ship.qt:   {state: off | idle | aligning | traveling | cooldown, spool, calibration (0 to 1),
                 dest (name, only while aligning or traveling to a named place), eta (s) and dist (m) (only while traveling)}
     ship:      heading (deg), altitude (m above sea level, only near a planet), radarAlt (m above the ground),
                vsi (m/s, climbing positive; all shown in feet), landed (true / false)
     sys:       gear, vtol (1 = deployed or deploying)
     actor.location: {path: [system, star, planet, moon, place], jurisdiction, armistice (true / false)}
   The stream has no position coordinates, so there are none on this page. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDNav = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }

  // Distance as the game's HUD writes it: m, km, Mm (thousand km), Gm (million km).
  function dist(m) {
    if (!num(m)) return "--";
    var a = Math.abs(m);
    if (a >= 1e9) return (a / 1e9).toFixed(a >= 1e10 ? 1 : 2) + unit("Gm");
    if (a >= 1e6) return (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + unit("Mm");
    if (a >= 1e3) return (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + unit("km");
    return Math.round(a) + unit("m");
  }
  // Time left: m:ss, or h:mm:ss from an hour.
  function eta(s) {
    if (!num(s)) return "--";
    s = Math.max(0, Math.round(s));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = ("0" + s % 60).slice(-2);
    return h ? h + ":" + ("0" + m).slice(-2) + ":" + ss : m + ":" + ss;
  }
  var CARD = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function heading(d) { return num(d) ? Math.round(d) % 360 + "°" + unit(CARD[Math.round(d / 45) % 8]) : "--"; }
  // Altitude in feet (user 2026-12-19, as on the Ship page's altitude gauge); the game sends metres.
  function alt(m) { return num(m) ? String(Math.round(m * U.k())).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + unit(U.ft()) : "--"; }

  // Quantum drive state: word and style. Traveling and aligning stand out in the accent colour.
  var QT = { off: ["Off", "q-off"], idle: ["Ready", "q-idle"], aligning: ["Aligning", "q-act"], traveling: ["Traveling", "q-act"], cooldown: ["Cooldown", "q-cool"] };
  function qtState(q) { return QT[q && q.state] || ["--", "q-none"]; }

  function pbar(label, v) {
    var p = num(v) ? Math.max(0, Math.min(1, v)) * 100 : null;
    return '<div class="row"><span class="k">' + label + '</span><div class="bar"><i style="width:' + (p === null ? 0 : Math.round(p)) + '%"></i></div>' +
      '<span class="v">' + (p === null ? "--" : Math.round(p) + "%") + "</span></div>";
  }
  function stat(label, html, cls) { return '<div class="nv-s' + (cls ? " " + cls : "") + '"><span>' + label + "</span><b>" + html + "</b></div>"; }
  // Status tag: on = reverse type, off = plain, none = faded.
  function tag(text, v) { return '<b class="nv-t ' + (v === true || v === 1 ? "on" : v === false || v === 0 ? "" : "none") + '">' + text + "</b>"; }

  // ship = S.ship, sys = S.sys, actor = S.actor. Returns {sub, g, html} like the other pages.
  function page(ship, sys, actor) {
    ship = ship || {}; sys = sys || {}; actor = actor || {};
    var q = ship.qt || {}, st = qtState(q), loc = actor.location || {}, path = loc.path || [];
    var vs = ship.vsi, vsTxt = num(vs) ? (vs > 0.15 ? "▲ " : vs < -0.15 ? "▼ " : "") + Math.round(Math.abs(vs) * U.k()).toLocaleString("en-US") + unit(U.fts()) : "--";

    var quantum = '<div class="box nv-q"><div class="nv-qh"><h2>Quantum drive</h2><b class="nv-qs ' + st[1] + '">' + st[0] + "</b></div>" +
      '<div class="nv-dest' + (q.dest ? "" : " none") + '">' + (q.dest ? esc(q.dest) : "No destination") + "</div>" +
      '<div class="nv-two">' + stat("Distance", dist(q.dist)) + stat("Time to arrival", eta(q.eta)) + "</div>" +
      pbar("Spool", q.spool) + pbar("Calibr.", q.calibration) + "</div>";

    var flight = '<div class="box"><h2>Flight</h2>' +
      stat("Heading", heading(ship.heading)) + stat("Altitude", alt(ship.altitude)) +
      stat("Above ground", alt(num(ship.altitude) ? ship.radarAlt : null)) + stat("Vert. speed", '<span class="' + (num(vs) && vs < -0.15 ? "nv-dn" : "") + '">' + vsTxt + "</span>") +
      '<div class="nv-tags">' + tag("LANDED", ship.landed) + tag("GEAR", sys.gear) + tag("VTOL", sys.vtol) + "</div></div>";

    // Location: the last place name big, the rest as a smaller trail above it ("Stanton › ArcCorp").
    var here = path.length ? path[path.length - 1] : null;
    var trail = path.slice(0, -1).filter(function (n, i) { return !(i === 0 && /system$/i.test(n) && path.length > 2); });
    var location = '<div class="box"><h2>Location</h2>' +
      '<div class="nv-trail">' + (trail.length ? trail.map(esc).join(" › ") : "&nbsp;") + "</div>" +
      '<div class="nv-here' + (here ? "" : " none") + '">' + (here ? esc(here) : "Unknown") + "</div>" +
      stat("Jurisdiction", loc.jurisdiction ? '<span class="nv-sm">' + esc(loc.jurisdiction) + "</span>" : "--", "nv-jur") +
      '<div class="nv-tags">' + (loc.armistice ? '<b class="nv-t on arm">ARMISTICE ZONE</b>' : tag("ARMISTICE ZONE", path.length ? false : null)) + "</div></div>";

    return { sub: "QT: " + st[0], g: "auto 1fr", html: quantum + '<div class="nv-row">' + flight + location + "</div>" };
  }

  return { page: page, dist: dist, eta: eta, heading: heading, qtState: qtState };
});
