// Argo Ship page (renderer/argo.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const AR = require("../renderer/argo.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Argo Ship page", () => {
  test("text", () => {
    assert.equal(AR.feet(m(39416)), "39,416"); assert.equal(AR.feet(m(328000)), "328K"); assert.equal(AR.feet(3.4e11), "---");
    assert.equal(AR.rate(m(-1190)), "\u25BC1,190"); assert.equal(AR.rate(null), "---"); assert.equal(AR.pct(null), "--"); assert.equal(AR.pct(63.6), "64%");
    assert.deepEqual(AR.heading(281), ["281", "W"]); assert.equal(AR.gearText("retracted")[0], "GEAR UP"); assert.equal(AR.gearText(null)[0], "");
  });
  test("the name plate: wide letters for short names, narrow for long ones", () => {
    assert.deepEqual(AR.nameFit("Argo RAFT"), [21, 125]); const q = AR.nameFit("Argo MOLE Carbon Edition"); assert.equal(q[1], 75); assert.ok(q[0] >= 12 && q[0] < 19); assert.deepEqual(AR.nameFit(null), [21, 125]);
  });
  test("landing display from 5,000 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => AR.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(5200, false), false); assert.equal(at(4990, false), true); assert.equal(at(5200, true), true); assert.equal(at(5500, true), false); assert.equal(at(3, false, true), true);
    assert.equal(AR.landing(CK.ground({}), true), false, "gone without a reading");
  });
  test("the last 500 ft take half of the height scale", () => {
    assert.deepEqual([5000, 2750, 500, 0].map(AR.groundY), [150, 216.3, 282.5, 415]);
    let last = 0; for (let ft = 6000; ft >= 0; ft -= 50) { const y = AR.groundY(ft); assert.ok(y >= last && y >= 150 && y <= 415); last = y; }
  });
  test("fuel bars: a cell per 5 %, never empty while there is fuel", () => {
    assert.deepEqual([null, 0, 1, 5, 64, 100].map(AR.cells), [0, 0, 1, 1, 13, 20]); assert.equal(AR.ladder(564, 0), ""); assert.equal(AR.ladder(564, 3).split("M").length, 4);
  });
  test("a shield arc is lit from its middle, the hull from nose to tail", () => {
    assert.deepEqual(AR.dash(40), ["40 200", "-30"]); const b = G.FALLBACK.box; assert.ok(AR.hullTop(b, 100) < AR.hullTop(b, 50) && AR.hullTop(b, 50) < AR.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = AR.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
