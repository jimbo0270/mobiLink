// Anvil Ship page (renderer/anvil.js) and the shared ground-proximity states (renderer/cockpit.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const AV = require("../renderer/anvil.js"), CK = require("../renderer/cockpit.js"), G = require("../renderer/gauge.js");
const blocks = (p) => (p.match(/M/g) || []).length, m = (ft) => ft / G.FT;

describe("Ground proximity", () => {
  const at = (ft, more) => CK.ground({ altitude: 100, radarAlt: m(ft), ...more }).state;
  test("states by height", () => {
    assert.equal(at(40000), "far"); assert.equal(at(501), "far"); assert.equal(at(499), "near"); assert.equal(at(51), "near"); assert.equal(at(49), "low"); assert.equal(at(0), "low");
  });
  test("landed only near the ground, or with no height", () => {
    assert.equal(at(12, { landed: true }), "landed"); assert.equal(at(12, { landed: false }), "low"); assert.equal(at(20000, { landed: true }), "far");
    assert.equal(CK.ground({ altitude: null, radarAlt: null, landed: true }).state, "landed");
  });
  test("space: no reading or nonsense", () => {
    assert.equal(CK.ground({ altitude: null, radarAlt: 10 }).state, "none"); assert.equal(CK.ground({}).state, "none");
    assert.deepEqual(CK.ground({ altitude: 5, radarAlt: 3.4e11 }), { state: "none", ft: null });
  });
});

describe("Anvil Ship page", () => {
  test("text", () => {
    assert.equal(AV.feet(m(47391)), "47,391"); assert.equal(AV.feet(m(328000)), "328K"); assert.equal(AV.feet(m(-120)), "-120"); assert.equal(AV.feet(3.4e11), "---"); assert.equal(AV.feet(null), "---");
    assert.equal(AV.rate(m(-1190)), "\u25BC 1,190"); assert.equal(AV.rate(m(5)), "\u25B2 5"); assert.equal(AV.rate(0), "0"); assert.equal(AV.rate(null), "---");
    assert.equal(AV.pct(90.6), "91"); assert.equal(AV.pct(null), "--");
  });
  test("scales stay inside their boxes", () => {
    assert.equal(AV.altY(10), 505); assert.equal(AV.altY(1e6), 240); assert.equal(AV.altY(-50), 505); assert.equal(AV.altY(1e9), 240);
    assert.equal(AV.groundY(0), 378); assert.equal(AV.groundY(500), 268); assert.equal(AV.groundY(9000), 268);
    assert.equal(AV.gX(0), 258); assert.equal(AV.gX(40), 458);
  });
  test("blocks lit", () => {
    assert.equal(AV.lit(100, 26), 26); assert.equal(AV.lit(0, 26), 0); assert.equal(AV.lit(0.5, 26), 1); assert.equal(AV.lit(null, 26), 0);
  });
  test("shield blocks go out from the ends", () => {
    for (const f of ["front", "right", "back", "left"]) {
      assert.deepEqual([100, 50, 1, 0].map((v) => blocks(AV.shieldPaths(f, v)[0])), [13, 7, 1, 0]);
      for (const v of [0, 37, 100]) assert.equal(AV.shieldPaths(f, v).reduce((n, p) => n + blocks(p), 0), 13);
    }
  });
  test("hull light runs from nose to tail", () => {
    const b = G.FALLBACK.box; assert.ok(AV.hullTop(b, 100) < AV.hullTop(b, 50) && AV.hullTop(b, 50) < AV.hullTop(b, 0)); assert.equal(AV.hullTop(b, null), AV.hullTop(b, 0));
  });
  test("markup has each moving part once", () => {
    const h = AV.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.ok(!/undefined|NaN/.test(h));
  });
});
