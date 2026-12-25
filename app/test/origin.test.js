// Origin Ship page (renderer/origin.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const OG = require("../renderer/origin.js"), G = require("../renderer/gauge.js");
const m = (ft) => ft / G.FT;

describe("Origin Ship page", () => {
  test("text", () => {
    assert.equal(OG.feet(m(47391)), "47,391"); assert.equal(OG.feet(m(328000)), "328K"); assert.equal(OG.feet(3.4e11), "---"); assert.equal(OG.feet(null), "---");
    assert.equal(OG.rate(m(-1190)), "\u25BC1,190"); assert.equal(OG.rate(m(5), " "), "\u25B2 5"); assert.equal(OG.rate(0), "0"); assert.equal(OG.rate(null), "---");
    assert.equal(OG.pct(90.6), "91"); assert.equal(OG.pct(null), "--");
  });
  test("scales stay inside their boxes", () => {
    assert.equal(OG.altY(10), 508); assert.equal(OG.altY(1e6), 246); assert.equal(OG.altY(-50), 508); assert.equal(OG.altY(1e9), 246);
    assert.equal(OG.groundY(0), 382); assert.equal(OG.groundY(500), 297); assert.equal(OG.groundY(9000), 297);
    assert.equal(OG.gX(0), 190); assert.equal(OG.gX(40), 342);
  });
  test("fuel pills lit", () => { assert.deepEqual([100, 64, 1, 0, null].map((v) => OG.lit(v, 10)), [10, 6, 1, 0, 0]); });
  test("a shield arc shrinks with its level, and is gone at zero", () => {
    const len = (v) => { const n = OG.arc(104, "front", v).match(/-?[\d.]+/g).map(Number); return n[7] - n[0]; };
    assert.ok(len(100) > len(50) && len(50) > len(10)); assert.equal(OG.arc(104, "front", 0), "");
  });
  test("hull light runs from nose to tail", () => {
    const b = G.FALLBACK.box; assert.ok(OG.hullTop(b, 100) < OG.hullTop(b, 50) && OG.hullTop(b, 50) < OG.hullTop(b, 0)); assert.equal(OG.hullTop(b, null), OG.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = OG.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
