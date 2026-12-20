/* Contract page (user 2026-12-20): the contract the player tracks, from actor.state.tracked_contract, plus the
   wallet (actor.state.uec_balance). A fifth page in the Menu cycle.
   Input (src/adapter.js, S.actor):
     contract: {id, title, giver, objective (current objective text), done, total (visible objectives completed / in all),
                endsAt (UTC ms, null = no time limit), revision} or null when no contract is tracked
     uec: aUEC balance
   The game sends the details only when they change (a new revision), so the adapter keeps the last ones.
   Builds markup as text, so the tests can check it. Loaded in the renderer as window.MFDContract. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDContract = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  // Time left: "2d 4h", "3:04:15", "12:09"; "Expired" at 0. Level: warn under 10 min, bad under 2 min.
  function timeLeft(endsAt, now) {
    if (!num(endsAt)) return { text: "No time limit", cls: "none" };
    var s = Math.floor((endsAt - now) / 1000);
    if (s <= 0) return { text: "Expired", cls: "bad" };
    var d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, ss = ("0" + s % 60).slice(-2);
    var t = d ? d + "d " + h + "h" : Math.floor(s / 3600) ? Math.floor(s / 3600) + ":" + ("0" + m).slice(-2) + ":" + ss : m + ":" + ss;
    return { text: t, cls: s < 120 ? "bad" : s < 600 ? "warn" : "" };
  }

  function wallet(uec) {
    return '<div class="box ct-wal"><span class="ct-k">Wallet</span><b>' + (num(uec) ? commas(uec) : "--") + '<span class="unit">aUEC</span></b></div>';
  }

  function page(c, uec, now) {
    now = num(now) ? now : Date.now();
    if (!c || !c.title) {
      return { sub: "No contract tracked", g: "1fr auto", html:
        '<div class="box ct-none"><b>No contract tracked</b><span>Track a contract in mobiGlas to see it here.</span></div>' + wallet(uec) };
    }
    var tl = timeLeft(c.endsAt, now);
    var hasProg = num(c.total) && c.total > 0, done = num(c.done) ? c.done : 0;
    var pct = hasProg ? Math.max(0, Math.min(100, done / c.total * 100)) : 0;
    // One pip per objective when there are few, otherwise a bar.
    var prog = !hasProg ? '<div class="ct-np">No objectives shown</div>' :
      c.total <= 12 ? '<div class="ct-pips">' + Array.apply(null, Array(c.total)).map(function (_, i) { return '<i class="' + (i < done ? "f" : "") + '"></i>'; }).join("") + "</div>" :
      '<div class="bar"><i style="width:' + Math.round(pct) + '%"></i></div>';
    var html =
      '<div class="box ct-head"><span class="ct-k">Tracked contract</span><div class="ct-title">' + esc(c.title) + "</div>" +
        '<div class="ct-giver">' + (c.giver ? "Issued by <b>" + esc(c.giver) + "</b>" : "&nbsp;") + "</div></div>" +
      '<div class="box ct-obj"><span class="ct-k">Current objective</span><div class="ct-otext' + (c.objective ? "" : " none") + '">' +
        (c.objective ? esc(c.objective) : "No active objective") + "</div></div>" +
      '<div class="ct-row"><div class="box ct-prog"><span class="ct-k">Objectives</span><b class="ct-big">' + (hasProg ? done + '<span class="unit">of ' + c.total + "</span>" : "--") + "</b>" + prog + "</div>" +
        '<div class="box ct-time ct-' + tl.cls + '"><span class="ct-k">Time left</span><b class="ct-big">' + tl.text + "</b></div></div>" +
      wallet(uec) +
      (c.id ? '<div class="ct-id">ID ' + esc(c.id) + "</div>" : "");
    return { sub: c.title, g: "auto auto 1fr auto" + (c.id ? " auto" : ""), html: html };
  }

  return { page: page, timeLeft: timeLeft };
});
