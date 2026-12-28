// Kruger Ship page (renderer/kruger.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const KR = require("../renderer/kruger.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Kruger Ship page", () => {
  test("text", () => {
    assert.equal(KR.feet(m(39416)), "39,416"); assert.equal(KR.feet(m(328000)), "328K"); assert.equal(KR.feet(3.4e11), "---");
    assert.equal(KR.rate(m(-1190)), "\u25BC1,190"); assert.equal(KR.rate(0), "0"); assert.equal(KR.pct(null), "--");
    assert.deepEqual(KR.heading(281), ["281", "W"]); assert.deepEqual(KR.heading(359.7), ["0", "N"]);
    assert.equal(KR.gearText("retracted")[0], "GEAR UP"); assert.equal(KR.gearText(null)[0], "");
  });
  test("the name badge shrinks for long names", () => {
    assert.equal(KR.nameSize("Kruger L-21 Wolf"), 35); assert.equal(KR.nameSize("Kruger P-72 Archimedes Emerald"), 26); assert.equal(KR.nameSize(null), 35);
  });
  test("speedometer changes scale above 600 mph (300 m/s in metric), without flickering there", () => {
    const U = require("../renderer/units.js"), sc = (v, was) => KR.scale(v, was);
    assert.equal(sc(550, 600), 600); assert.equal(sc(601, 600), 3600); assert.equal(sc(590, 3600), 3600); assert.equal(sc(500, 3600), 600);
    U.set(true); try { assert.equal(sc(250, 300), 300); assert.equal(sc(301, 300), 1500); assert.equal(sc(290, 1500), 1500); assert.equal(sc(279, 1500), 300); } finally { U.set(false); }
    assert.equal(KR.sweep(150), "100 300"); assert.equal(KR.sweep(null), "0 300");
  });
  test("landing display from 500 ft, and the ladder goes out from the top", () => {
    const at = (ft, was, landed) => KR.landing(CK.ground({ altitude: 900, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(499, false), true); assert.equal(at(520, true), true); assert.equal(at(600, true), false); assert.equal(at(3, false, true), true);
    const lit = (ft) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => KR.rung(ft, i));
    assert.deepEqual(lit(500), [1, 1, 1, 1, 1, 1, 1, 1]); assert.deepEqual(lit(250), [1, 1, 1, 1, 0, 0, 0, 0]); assert.deepEqual(lit(0), [1, 0, 0, 0, 0, 0, 0, 0]);
  });
  test("a shield arc is lit from its middle, the hull from nose to tail", () => {
    assert.deepEqual(KR.dash(40), ["40 200", "-30"]); const b = G.FALLBACK.box; assert.ok(KR.hullTop(b, 100) < KR.hullTop(b, 50) && KR.hullTop(b, 50) < KR.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = KR.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
