// RSI Ship page (renderer/rsi.js).
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const RS = require("../renderer/rsi.js"), G = require("../renderer/gauge.js");
const m = (ft) => ft / G.FT;

describe("RSI Ship page", () => {
  test("text", () => {
    assert.equal(RS.feet(m(39416)), "39,416"); assert.equal(RS.feet(m(328000)), "328K"); assert.equal(RS.feet(3.4e11), "---");
    assert.equal(RS.rate(m(-1190)), "\u25BC1,190"); assert.equal(RS.rate(m(5), " "), "\u25B2 5"); assert.equal(RS.rate(null), "---");
    assert.equal(RS.pct(90.6), "91"); assert.equal(RS.pct(null), "--");
    assert.deepEqual([7, 19, 252, 1250, 12500].map(RS.zeros), ["000", "00", "0", "", ""]);
  });
  test("heading with its compass point", () => {
    assert.deepEqual(RS.heading(281), ["281\u00B0", "W"]); assert.deepEqual(RS.heading(359.7), ["0\u00B0", "N"]); assert.deepEqual(RS.heading(-45), ["315\u00B0", "NW"]); assert.deepEqual(RS.heading(null), ["---", ""]);
  });
  test("scales stay inside their boxes", () => {
    assert.equal(RS.altY(10), 376); assert.equal(RS.altY(1e6), 182); assert.equal(RS.altY(-50), 376); assert.equal(RS.altY(1e9), 182);
    assert.equal(RS.groundY(0), 334); assert.equal(RS.groundY(250), 278); assert.equal(RS.groundY(9000), 222);
    assert.equal(RS.gX(0), 153); assert.equal(RS.gX(-15), 469); assert.equal(RS.gX(40), 469);
  });
  test("fuel bars: one for each tenth, and never none while there is fuel", () => {
    assert.deepEqual([null, 0, 1, 14, 64, 81, 100, 200].map(RS.pills), [0, 0, 1, 1, 6, 8, 10, 10]);
  });
  test("a shield bar is lit from its middle", () => {
    assert.deepEqual(RS.dash(100), ["100 200", "0"]); assert.deepEqual(RS.dash(40), ["40 200", "-30"]);
  });
  test("hull light runs from nose to tail", () => {
    const b = G.FALLBACK.box; assert.ok(RS.hullTop(b, 100) < RS.hullTop(b, 50) && RS.hullTop(b, 50) < RS.hullTop(b, 0));
  });
  test("markup has each moving part once, and every id it refers to", () => {
    const h = RS.html(), keys = [...h.matchAll(/data-k="([^"]+)"/g)].map((q) => q[1]), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((q) => q[1]);
    assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(ids).size, ids.length); assert.ok(!/undefined|NaN/.test(h));
    for (const q of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(q[1]), q[1]);
  });
});
