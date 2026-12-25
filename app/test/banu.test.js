// Banu Ship page (renderer/banu.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const BN = require("../renderer/banu.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Banu Ship page", () => {
  test("text", () => {
    assert.equal(BN.feet(m(39416)), "39,416"); assert.equal(BN.feet(3.4e11), "---"); assert.equal(BN.rate(m(-1190)), "\u25BC1,190");
    assert.deepEqual([-234.4, null, 45200].map(BN.speed), ["234", "---", "45K"]); assert.deepEqual(BN.heading(281), ["281", "W"]);
    assert.equal(BN.nameSize("Banu Defender"), 22); assert.ok(BN.nameSize("Banu Defender Mystery Edition Two") < 17);
  });
  test("landing display from 500 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => BN.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(490, false), true); assert.equal(at(520, true), true); assert.equal(at(560, true), false); assert.equal(at(3, false, true), true);
    assert.equal(BN.landing(CK.ground({}), true), false, "gone without a reading"); assert.deepEqual([540, 500, 100, 0].map(BN.groundY), [149, 149, 465, 544]);
  });
  test("fuel cells fill one after the other from the bottom", () => {
    assert.deepEqual([0, 5, 10, 100].map(BN.fuelY), [402, 392.5, 376.4, 152.6]); assert.equal(BN.fuelY(null), 402);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = BN.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
