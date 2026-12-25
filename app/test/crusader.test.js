// Crusader Ship page (renderer/crusader.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const CU = require("../renderer/crusader.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Crusader Ship page", () => {
  test("text", () => {
    assert.equal(CU.feet(m(39416)), "39,416"); assert.equal(CU.feet(3.4e11), "---"); assert.equal(CU.rate(m(-1190)), "\u25BC1,190");
    assert.deepEqual([-234.4, null, 45200].map(CU.speed), ["234", "---", "45K"]); assert.deepEqual(CU.heading(281), ["281", "W"]);
    assert.equal(CU.nameSize("Crusader C2 Hercules"), 19); assert.ok(CU.nameSize("Crusader Mercury Star Runner Special Edition") < 15);
  });
  test("landing display from 3,000 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => CU.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(3100, false), false); assert.equal(at(2990, false), true); assert.equal(at(3100, true), true); assert.equal(at(3300, true), false); assert.equal(at(3, false, true), true);
    assert.equal(CU.landing(CK.ground({}), true), false, "gone without a reading");
    assert.deepEqual([3200, 3000, 1000, 500, 250, 0].map(CU.groundY), [398, 398, 310, 288, 233, 178], "the last 500 ft take half of the scale");
  });
  test("fuel cells fill one after the other from the bottom, and only cells with fuel get the light edge", () => {
    assert.deepEqual([0, 5, 10, 100].map(CU.fuelY), [376, 369.5, 354.6, 170.4]); assert.equal(CU.fuelY(null), 376);
    assert.deepEqual([0, 5, 10, 11, 100].map(CU.litY), [402, 360, 360, 338.6, 167.4]);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = CU.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
