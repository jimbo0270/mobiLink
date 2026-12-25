// Consolidated Outland Ship page (renderer/outland.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const OL = require("../renderer/outland.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js"), C = require("../renderer/core.js");
const m = (ft) => ft / G.FT;

describe("Consolidated Outland Ship page", () => {
  test("text", () => {
    assert.equal(OL.feet(m(39416)), "39,416"); assert.equal(OL.feet(3.4e11), "---"); assert.equal(OL.rate(m(-1190)), "\u25BC1,190");
    assert.equal(OL.speed(-234.4), "234"); assert.equal(OL.speed(null), "---"); assert.deepEqual(OL.heading(281), ["281", "W"]);
    assert.equal(OL.nameSize("C.O. Nomad"), 21); assert.ok(OL.nameSize("Consolidated Outland Mustang Delta") < 15);
  });
  test("landing display from 500 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => OL.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(520, false), false); assert.equal(at(490, false), true); assert.equal(at(520, true), true); assert.equal(at(560, true), false); assert.equal(at(3, false, true), true);
    assert.equal(OL.landing(CK.ground({}), true), false, "gone without a reading"); assert.deepEqual([500, 100, 0].map(OL.groundY), [140, 332, 380]);
  });
  test("fuel capsules fill one after the other from the bottom", () => {
    assert.deepEqual([0, 5, 10, 95, 100].map(OL.fuelY), [468, 458, 437, 179, 169]); assert.equal(OL.fuelY(null), 468);
  });
  test("the square keys in the style sheet are the buttons that never stay on", () => {
    const b = C.defaultButtons().OSB; // third to fifth on top; third and fourth right; third and fifth at the bottom
    assert.deepEqual([b.T.slice(2), b.R.slice(2, 4), [b.B[2], b.B[4]]].map((q) => q.map((o) => o.l)), [["Exit seat", "Accept", "ATC"], ["Dock", "Port lock"], ["Menu", "Mode"]]);
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = OL.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
