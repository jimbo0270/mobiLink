/* Diagnostics page (user 2026-12-20): game, network and server performance, to tell whether lag comes from the
   player's PC, the connection or the game server. Opened and closed with a spare AMPCD button (config pad.extra:
   "mfd:diagnostics"), on any screen. Not in the Menu cycle.
   Data: game.debug (CIG's schema, GameDebugInfo), only sent while Debug Info is on in the game (Options > FOIP),
   refreshed about once a second. Builds markup as text, so the tests can check it. Loaded as window.MFDDiagnostics.

   Input (src/adapter.js): dbg = {fps, frameMs, mainMs, renderMs, gpuMs, vramUsed, vramBudget, ping, loss, kbpsIn,
   kbpsOut, serverFps, serverMinMs, serverMaxMs, hitches, shard, universeMs} (missing = null), or null (none sent). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDDiagnostics = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Thresholds: first guesses for Star Citizen (server FPS is often 10 to 30; under 6 is badly loaded).
  var LIM = { fps: [30, 20], ping: [150, 250], loss: [1, 5], serverFps: [15, 6], vram: [90, 98] };
  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function unit(u) { return '<span class="unit">' + u + "</span>"; }
  // Level for a value where low is bad (fps) or high is bad (ping, loss, vram %).
  function low(v, l) { return !num(v) ? "none" : v < l[1] ? "bad" : v < l[0] ? "warn" : "ok"; }
  function high(v, l) { return !num(v) ? "none" : v > l[1] ? "bad" : v > l[0] ? "warn" : "ok"; }
  function f(v, d, u) { return num(v) ? v.toFixed(d) + (u ? unit(u) : "") : "--"; }
  function stat(label, html, lvl) { return '<div class="mn-s"><span>' + label + '</span><b class="dg-' + (lvl || "") + '">' + html + "</b></div>"; }
  function big(v, d, u, lvl) { return '<div class="dg-big dg-' + lvl + '">' + f(v, d, u) + "</div>"; }
  function rate(kbps) { return !num(kbps) ? "--" : kbps >= 1000 ? (kbps / 1000).toFixed(1) + unit("Mbit/s") : Math.round(kbps) + unit("kbit/s"); }

  // What is holding the frame rate back: the longest of main thread, render thread and GPU time.
  function limiter(d) {
    var c = [["CPU (main thread)", d.mainMs], ["CPU (render thread)", d.renderMs], ["GPU", d.gpuMs]].filter(function (x) { return num(x[1]); });
    if (!c.length) return "";
    c.sort(function (a, b) { return b[1] - a[1]; });
    return c[0][0];
  }
  // One-line verdict at the top: where the lag is most likely coming from.
  function verdict(d) {
    var sv = low(d.serverFps, LIM.serverFps), net = [high(d.ping, LIM.ping), high(d.loss, LIM.loss)], pc = low(d.fps, LIM.fps);
    if (sv === "bad") return { lvl: "bad", t: "Game server struggling", s: "Server FPS is very low: not your PC" };
    if (net.indexOf("bad") >= 0) return { lvl: "bad", t: "Connection problem", s: "High ping or packet loss" };
    if (pc === "bad") return { lvl: "bad", t: "Low frame rate", s: "Limited by " + (limiter(d) || "your PC") };
    if (sv === "warn") return { lvl: "warn", t: "Server under load", s: "Expect some desync" };
    if (net.indexOf("warn") >= 0) return { lvl: "warn", t: "Connection fair", s: "Ping or packet loss raised" };
    if (pc === "warn") return { lvl: "warn", t: "Frame rate fair", s: "Limited by " + (limiter(d) || "your PC") };
    return { lvl: "ok", t: "All good", s: "PC, connection and server running well" };
  }

  function page(d) {
    if (!d) return { sub: "No data", g: "1fr", html: '<div class="box dg-none"><h2>No diagnostics data</h2>' +
      "<p>Turn on <b>Debug Info</b> in the game:<br>Options \u203A FOIP \u203A Debug Info</p><p>Press the same button again to close this page.</p></div>" };
    var v = verdict(d), vr = num(d.vramUsed) && num(d.vramBudget) && d.vramBudget > 0 ? d.vramUsed / d.vramBudget * 100 : null, vl = high(vr, LIM.vram);
    var html = '<div class="box dg-v dg-v-' + v.lvl + '"><b>' + v.t + "</b><span>" + v.s + "</span></div>" +
      '<div class="dg-row">' +
        '<div class="box"><h2>Your PC</h2>' + big(d.fps, 0, "fps", low(d.fps, LIM.fps)) +
          stat("Frame", f(d.frameMs, 1, "ms")) + stat("Main thread", f(d.mainMs, 1, "ms")) + stat("Render", f(d.renderMs, 1, "ms")) + stat("GPU", f(d.gpuMs, 1, "ms")) +
          stat("Limited by", limiter(d) || "--") + "</div>" +
        '<div class="box"><h2>Connection</h2>' + big(d.ping, 0, "ms", high(d.ping, LIM.ping)) +
          stat("Packet loss", f(d.loss, 1, "%"), high(d.loss, LIM.loss)) + stat("Down", rate(d.kbpsIn)) + stat("Up", rate(d.kbpsOut)) + "</div>" +
      "</div>" +
      '<div class="dg-row">' +
        '<div class="box"><h2>Game server</h2>' + big(d.serverFps, 0, "fps", low(d.serverFps, LIM.serverFps)) +
          stat("Frame time", num(d.serverMinMs) && num(d.serverMaxMs) ? d.serverMinMs.toFixed(0) + "\u2013" + d.serverMaxMs.toFixed(0) + unit("ms") : "--") +
          stat("Hitches", num(d.hitches) ? String(d.hitches) : "--", num(d.hitches) && d.hitches > 0 ? "warn" : "") + "</div>" +
        '<div class="box"><h2>Session</h2>' + stat("Shard", d.shard ? '<span class="dg-shard">' + esc(d.shard) + "</span>" : "--") +
          stat("VRAM", num(d.vramUsed) ? (d.vramUsed / 1024).toFixed(1) + (num(d.vramBudget) ? " / " + (d.vramBudget / 1024).toFixed(1) : "") + unit("GB") : "--", vl === "none" ? "" : vl) +
          (num(vr) ? '<div class="bar ' + (vl === "ok" ? "" : vl) + '"><i style="width:' + Math.min(100, vr).toFixed(0) + '%"></i></div>' : "") +
          stat("SC date", num(d.universeMs) ? new Date(d.universeMs).toISOString().slice(0, 10) : "--") +
          stat("SC time", num(d.universeMs) ? new Date(d.universeMs).toISOString().slice(11, 16) + unit("UTC") : "--") + "</div>" +
      "</div>";
    return { sub: "Debug Info \u00B7 about once a second", g: "auto 1fr 1fr", html: html };
  }

  return { page: page, verdict: verdict, limiter: limiter, LIM: LIM };
});
