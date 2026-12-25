// Aegis Ship page (renderer/aegis.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const AG = require("../renderer/aegis.js"), G = require("../renderer/gauge.js");
const m = (ft) => ft / G.FT;

describe("Aegis Ship page", () => {
  test("text", () => {
    assert.equal(AG.feet(m(39416)), "39,416"); assert.equal(AG.feet(m(328000)), "328K"); assert.equal(AG.feet(3.4e11), "---"); assert.equal(AG.feet(null), "---");
    assert.equal(AG.rate(m(-1190)), "\u25BC1,190"); assert.equal(AG.rate(m(5), " "), "\u25B2 5"); assert.equal(AG.rate(0), "0"); assert.equal(AG.rate(null), "---");
    assert.equal(AG.pct(90.6), "91"); assert.equal(AG.pct(null), "--");
  });
  test("scales stay inside their boxes", () => {
    assert.equal(AG.altY(10), 388); assert.equal(AG.altY(1e6), 216); assert.equal(AG.altY(-50), 388); assert.equal(AG.altY(1e9), 216);
    assert.equal(AG.groundY(0), 364); assert.equal(AG.groundY(250), 314); assert.equal(AG.groundY(9000), 264);
    assert.equal(AG.gY(0), 585); assert.equal(AG.gY(40), 511);
  });
  test("fuel blocks: each full quarter ends at the top of its block", () => {
    assert.equal(AG.fuelY(null), 585); assert.equal(AG.fuelY(0), 585); assert.equal(AG.fuelY(100), 511); assert.equal(AG.fuelY(200), 511);
    let last = 586; for (const p of [1, 24, 26, 49, 51, 74, 76, 99]) { const y = AG.fuelY(p); assert.ok(y < last, p + "%"); last = y; }
  });
  test("a shield arc shrinks with its level, and is gone at zero", () => {
    const len = (v) => { const n = AG.arc("front", v).match(/-?[\d.]+/g).map(Number); return n[7] - n[0]; };
    assert.ok(len(100) > len(50) && len(50) > len(10)); assert.equal(AG.arc("front", 0), "");
  });
  test("hull light runs from nose to tail", () => {
    const b = G.FALLBACK.box; assert.ok(AG.hullTop(b, 100) < AG.hullTop(b, 50) && AG.hullTop(b, 50) < AG.hullTop(b, 0)); assert.equal(AG.hullTop(b, null), AG.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = AG.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
