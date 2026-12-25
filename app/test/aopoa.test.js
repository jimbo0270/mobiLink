// Aopoa Ship page (renderer/aopoa.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const AO = require("../renderer/aopoa.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("Aopoa Ship page", () => {
  test("text", () => {
    assert.equal(AO.feet(m(39416)), "39,416"); assert.equal(AO.feet(3.4e11), "---"); assert.equal(AO.rate(m(-1190)), "\u25BC1,190");
    assert.deepEqual([-234.4, null, 1300, 45200, 2e8].map(AO.speed), ["234", "---", "1300", "45K", "200M"]); assert.deepEqual(AO.heading(281), ["281", "W"]);
    assert.equal(AO.nameSize("Khartu-al"), 25); assert.ok(AO.nameSize("Aopoa Khartu-al Mystery Edition") < 17);
  });
  test("landing display from 500 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => AO.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(490, false), true); assert.equal(at(520, true), true); assert.equal(at(560, true), false); assert.equal(at(3, false, true), true);
    assert.equal(AO.landing(CK.ground({}), true), false, "gone without a reading");
  });
  test("the frame sinks from the rim of the well to its floor", () => {
    assert.deepEqual([540, 500, 250, 0].map(AO.depth), [0, 0, 0.5, 1]);
    const box = (t) => { const n = AO.trap(t).match(/Q([\d.]+) ([\d.]+)/g).map((q) => q.slice(1).split(" ").map(Number)); return [n[0], n[2]]; };
    assert.deepEqual(box(0), [[294, 122], [554, 494]]); assert.deepEqual(box(1), [[344, 250], [478, 374]]);
  });
  test("fuel blocks fill one after the other from the bottom, boost from the bottom up", () => {
    assert.deepEqual([0, 5, 10, 95, 100].map(AO.fuelY), [454, 443, 426.5, 195.5, 184.5]); assert.equal(AO.fuelY(null), 454);
    assert.deepEqual([0, 50, 100, null].map(AO.boostY), [453, 319, 185, 453]);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = AO.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
