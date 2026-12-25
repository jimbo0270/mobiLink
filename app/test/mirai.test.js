// Mirai Ship page (renderer/mirai.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const MR = require("../renderer/mirai.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Mirai Ship page", () => {
  test("text", () => {
    assert.equal(MR.feet(m(39416)), "39,416"); assert.equal(MR.feet(3.4e11), "---"); assert.equal(MR.rate(m(-1190)), "\u25BC1,190");
    assert.deepEqual([-234.4, null, 45200].map(MR.speed), ["234", "---", "45K"]); assert.deepEqual(MR.heading(281), ["281", "W"]);
    assert.equal(MR.nameSize("Mirai Guardian"), 18); assert.ok(MR.nameSize("Mirai Guardian Mystery Edition Two") < 16);
  });
  test("landing display from 500 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => MR.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(490, false), true); assert.equal(at(520, true), true); assert.equal(at(560, true), false); assert.equal(at(3, false, true), true);
    assert.equal(MR.landing(CK.ground({}), true), false, "gone without a reading"); assert.deepEqual([540, 500, 100, 0].map(MR.groundY), [134, 134, 334, 384]);
  });
  test("fuel cells fill one after the other from the bottom; white edges on those with fuel", () => {
    assert.deepEqual([0, 5, 10, 100].map(MR.fuelY), [411, 402.5, 384.5, 155.5]); assert.equal(MR.fuelY(null), 411);
    assert.deepEqual([0, 5, 10, 11, 100].map(MR.cellY), [416, 389.5, 389.5, 363, 151]);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = MR.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
