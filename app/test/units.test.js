"use strict";
const { describe, test, afterEach } = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const U = require("../renderer/units.js"), G = require("../renderer/gauge.js"), MN = require("../renderer/mining.js");
const { loadConfig } = require("../src/config");

describe("Units: AMPCD button 23", () => {
  afterEach(() => U.set(false));
  test("imperial by default, metric on request", () => {
    assert.equal(U.metric(), false); assert.equal(Math.round(U.spd(100)), 224); assert.equal(U.mph(), "mph"); assert.equal(U.temp(100), 212); assert.equal(Math.round(100 * U.k()), 328);
    U.set(true); assert.equal(U.spd(100), 100); assert.equal(U.mph(), "m/s"); assert.equal(U.temp(100), 100); assert.equal(U.k(), 1); assert.equal(U.ft(), "m"); assert.equal(Math.round(U.h(500)), 152);
    assert.equal(U.spd(null), null); assert.equal(U.h(null), null);
  });
  test("scale marks", () => {
    assert.equal(U.mark(500), 500); assert.equal(U.mark("10K"), "10K");
    U.set(true); assert.equal(U.mark(500), 150); assert.equal(U.mark("10K"), "3K"); assert.equal(U.mark(5000), 1500);
  });
  test("pages follow the switch", () => {
    const h = () => JSON.stringify(MN.page({ speed: 10, altitude: 100, radarAlt: 100 }, { G, ann: {} }));
    assert.match(h(), /mph/); U.set(true); assert.doesNotMatch(h(), /mph/);
  });
  test("button 23 is linked, and every page script gets the module before it needs it", () => {
    assert.equal(loadConfig(path.join(__dirname, "..", "config.json")).pad.extra["23"], "mfd:units");
    const html = fs.readFileSync(path.join(__dirname, "../renderer/index.html"), "utf8"), at = (f) => html.indexOf('src="' + f + '"');
    assert.ok(at("units.js") > 0 && at("units.js") < at("gauge.js")); assert.ok(at("quantum.js") > 0 && at("quantum.js") < at("drake.js"));
  });
});
