"use strict";
const { describe, test } = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const Q = require("../renderer/quantum.js"), DK = require("../renderer/drake.js"), G = require("../renderer/gauge.js");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../config.json"), "utf8"));

describe("Quantum travel", () => {
  test("what the drive is doing", () => {
    const p = (state, calibration, spool) => { const r = Q.phase({ state, calibration, spool }); return [r.p, r.word]; };
    assert.deepEqual(p("off", 0, 0), ["", ""]); assert.deepEqual(p("idle", 0, 0), ["", ""]); assert.deepEqual(p("cooldown", 1, 1), ["", ""]); assert.deepEqual(Q.phase(null).p, "");
    assert.deepEqual(p("aligning", 0.567, 0.2), ["cal", "Calibrating 56%"]); assert.deepEqual(p("aligning", 1, 0.8), ["cal", "Spooling 80%"]);
    assert.deepEqual(p("aligning", 1, 1), ["rdy", "Ready to jump"]); assert.deepEqual(p("idle", 1, 1), ["rdy", "Ready to jump"]); assert.deepEqual(p("idle", 0.3, 0), ["cal", "Calibrating 30%"]);
    assert.deepEqual(p("aligning"), ["cal", "Calibrating"]); assert.deepEqual(p("idle", 0, 1), ["", ""]); assert.equal(p("traveling", 1, 1)[0], "go");
  });
  test("progress counts from the longest distance of this jump", () => {
    const j = Q.createJump(), go = (dist) => j.push({ state: "traveling", dist });
    assert.equal(go(null), null); assert.equal(go(1000), 0); assert.equal(go(250), 75); assert.equal(go(null), null); assert.equal(go(0), 100);
    assert.equal(j.push({ state: "cooldown" }), null); assert.equal(go(400), 0);
  });
  test("distance and time as text", () => {
    assert.deepEqual(Q.dist(16.94e9), ["16.9", "Gm"]); assert.deepEqual(Q.dist(148.3e9), ["148", "Gm"]); assert.deepEqual(Q.dist(1.234e9), ["1.23", "Gm"]); assert.deepEqual(Q.dist(999.6e6), ["1.00", "Gm"]);
    assert.deepEqual(Q.dist(45e6), ["45.0", "Mm"]); assert.deepEqual(Q.dist(1500), ["1.5", "km"]); assert.deepEqual(Q.dist(80), ["80", "m"]); assert.deepEqual(Q.dist(null), ["--", ""]);
    assert.equal(Q.eta(80), "1:20"); assert.equal(Q.eta(3723), "1:02:03"); assert.equal(Q.eta(null), "-:--"); assert.equal(Q.eta(-2), "0:00");
    assert.deepEqual(Q.two("Everus Harbor"), ["Everus", "Harbor"]); assert.deepEqual(Q.two("Lorville"), ["Lorville", ""]);
  });
  test("every cockpit maker has its colours and, except Drake, a jump screen", () => {
    const ids = cfg.themes.map((t) => t.cockpit).filter(Boolean); assert.equal(ids.length, 15);
    ids.concat("std").forEach((id) => {
      const m = Q.MAKERS[id]; assert.ok(m && m.cal && m.rdy && m.ink, id); assert.notEqual(m.cal, m.rdy);
      if (id === "drake") return;
      const h = Q.html(id, G.FALLBACK); assert.doesNotMatch(h, /undefined|NaN/, id);
      ["eta", "dist", "unit", "pct", "fuelt", "ship"].concat(id === "esperia" ? ["dest1", "dest2", "ring"] : ["dest", "run"], id === "gatac" ? "slant" : id === "kruger" ? [] : "fuel").forEach((k) => assert.equal(h.split('data-q="' + k + '"').length, 2, id + " " + k));
    });
  });
  test("Drake's flaps keep their length", () => {
    assert.equal(DK.etaText(80), "  01:20"); assert.equal(DK.etaText(3723), "1:02:03"); assert.equal(DK.etaText(null), "  --:--"); assert.equal(DK.etaText(43200).length, 7);
    ["Everus Harbor", null, "Admin - Covalex Distribution Centre"].forEach((s) => assert.equal(DK.destText(s).length, 20));
  });
});
