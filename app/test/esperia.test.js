// Esperia Ship page (renderer/esperia.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const ES = require("../renderer/esperia.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Esperia Ship page", () => {
  test("text", () => {
    assert.equal(ES.feet(m(39416)), "39,416"); assert.equal(ES.feet(3.4e11), "---"); assert.equal(ES.rate(m(-1190)), "\u25BC1,190");
    assert.deepEqual([-234.4, null, 45200].map(ES.speed), ["234", "---", "45K"]); assert.deepEqual(ES.heading(281), ["281", "W"]);
    assert.equal(ES.nameSize("Esperia Glaive"), 21); assert.ok(ES.nameSize("Esperia Prowler Utility Edition Two") < 16);
  });
  test("landing display from 500 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => ES.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(490, false), true); assert.equal(at(520, true), true); assert.equal(at(560, true), false); assert.equal(at(3, false, true), true);
    assert.equal(ES.landing(CK.ground({}), true), false, "gone without a reading"); assert.deepEqual([540, 500, 100, 0].map(ES.groundY), [132, 132, 348, 402]); assert.deepEqual([500, 0].map(ES.halfW), [41, 4]);
  });
  test("fuel cells fill one after the other from the bottom, and only cells with fuel get the pink edge", () => {
    assert.deepEqual([0, 5, 10, 100].map(ES.fuelY), [377, 370.3, 355.6, 170.9]); assert.equal(ES.fuelY(null), 377);
    assert.deepEqual([0, 5, 10, 11, 100].map(ES.litY), [402, 361, 361, 339.6, 168.4]);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = ES.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
