// MISC Ship page (renderer/misc.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const MI = require("../renderer/misc.js"), G = require("../renderer/gauge.js"), CK = require("../renderer/cockpit.js");
const m = (ft) => ft / G.FT;

describe("MISC Ship page", () => {
  test("text", () => {
    assert.equal(MI.feet(m(39416)), "39,416"); assert.equal(MI.feet(m(328000)), "328K"); assert.equal(MI.feet(3.4e11), "---");
    assert.equal(MI.rate(m(-1190)), "\u25BC1,190"); assert.equal(MI.rate(m(-30), " "), "\u25BC 30"); assert.equal(MI.rate(0), "0"); assert.equal(MI.pct(null), "--");
    assert.deepEqual(MI.heading(281), ["281\u00B0", "W"]); assert.deepEqual(MI.heading(359.7), ["0\u00B0", "N"]);
  });
  test("landing display: up below 5,000 ft, and no jumping about at that height", () => {
    const at = (ft, was, landed) => MI.landing(CK.ground({ altitude: 9000, radarAlt: m(ft), landed }), was);
    assert.equal(at(5100, false), false); assert.equal(at(4990, false), true); assert.equal(at(5100, true), true); assert.equal(at(5500, true), false); assert.equal(at(12, false), true); assert.equal(at(3, false, true), true);
    assert.equal(MI.landing(CK.ground({}), true), false, "gone without a reading"); assert.equal(MI.landing(CK.ground({ landed: true }), false), true);
  });
  test("coming in with the gear up is a warning", () => {
    assert.equal(MI.gearText("deployed")[0], "GEAR DOWN"); assert.equal(MI.gearText("retracted")[0], "GEAR UP"); assert.notEqual(MI.gearText("retracted")[1], MI.gearText("deployed")[1]); assert.equal(MI.gearText(null)[0], "");
  });
  test("scales stay inside their boxes", () => {
    assert.deepEqual([0, 500, 5000, 9000].map(MI.groundY), [338, 226, 146, 146]);
    assert.equal(MI.gX(0), 162); assert.equal(MI.gX(-15), 376); assert.equal(MI.gX(40), 376);
  });
  test("a shield arc is lit from its middle, the hull from nose to tail", () => {
    assert.deepEqual(MI.dash(40), ["40 200", "-30"]); const b = G.FALLBACK.box; assert.ok(MI.hullTop(b, 100) < MI.hullTop(b, 50) && MI.hullTop(b, 50) < MI.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = MI.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
