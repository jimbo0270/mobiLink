// Gatac Ship page (renderer/gatac.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const GT = require("../renderer/gatac.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Gatac Ship page", () => {
  test("text", () => {
    assert.equal(GT.feet(m(39416)), "39,416"); assert.equal(GT.feet(m(328000)), "328K"); assert.equal(GT.feet(3.4e11), "---");
    assert.equal(GT.rate(m(-1190)), "\u25BC1,190"); assert.equal(GT.pct(null), "--"); assert.deepEqual(GT.heading(281), ["281", "W"]);
    assert.deepEqual(GT.speed(98.4), ["00", "98"]); assert.deepEqual(GT.speed(-1204), ["", "1204"]); assert.deepEqual(GT.speed(0), ["000", "0"]); assert.deepEqual(GT.speed(null), ["", "----"]);
    assert.equal(GT.nameSize("Gatac Railen"), 25); assert.ok(GT.nameSize("Gatac Syulen Mystery Edition") < 17);
  });
  test("landing display from 5,000 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => GT.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(5200, false), false); assert.equal(at(4990, false), true); assert.equal(at(5200, true), true); assert.equal(at(5500, true), false); assert.equal(at(3, false, true), true);
    assert.equal(GT.landing(CK.ground({}), true), false, "gone without a reading");
    assert.deepEqual([5000, 500, 0].map(GT.groundY), [152, 247, 342]);
  });
  test("fuel bars grow from the foot, mirrored on the right", () => {
    assert.deepEqual(GT.bar(0, 100), { lit: "M150 352L246 132", top: "M224 132H257" }); assert.equal(GT.bar(1, 50).lit, "M650 352L602 242"); assert.deepEqual(GT.bar(0, null), { lit: "", top: "" });
  });
  test("a shield arc is lit from its middle, the hull from nose to tail", () => {
    assert.deepEqual(GT.dash(40), ["40 200", "-30"]); const b = G.FALLBACK.box; assert.ok(GT.hullTop(b, 100) < GT.hullTop(b, 50) && GT.hullTop(b, 50) < GT.hullTop(b, 0));
  });
  test("markup has each moving part once, every id it refers to, and only plain letters", () => {
    const h = GT.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h)); assert.ok(/^[\x20-\x7e]*$/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
