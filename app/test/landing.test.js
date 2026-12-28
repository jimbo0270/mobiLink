"use strict";
const { describe, test } = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const L = require("../renderer/landing.js"), DK = require("../renderer/drake.js"), U = require("../renderer/units.js");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../config.json"), "utf8"));
const at = (ft, more) => Object.assign({ name: "A", gear: "deployed", altitude: 5000, radarAlt: ft === null ? null : ft / 3.28084, landed: false, speed: 5 }, more);
const run = (id) => { const w = L.createWatch(); return (ft, more, now) => w.push(at(ft, more), id, now || 0); };

describe("Landing screen", () => {
  test("comes up with the gear down, below the maker's height", () => {
    let p = run("aegis"); assert.equal(p(3100).on, false); assert.equal(p(2900, { gear: "retracted" }).on, false); assert.equal(p(2900, { gear: "deploying" }).on, true); assert.equal(p(2900).on, true);
    assert.equal(p(3100).on, true); assert.equal(p(3300).on, false); // no flicker at the edge
    assert.equal(p(2000).on, true); assert.equal(p(2000, { gear: "retracting" }).on, false);
    ["misc", "argo", "gatac"].forEach((id) => { p = run(id); assert.equal(p(4900).on, true, id); });
    p = run("std"); assert.equal(p(2900).on, true); p = run("drake"); assert.equal(p(3100).on, false); assert.equal(p(2900).on, true);
  });
  test("not in space", () => { const p = run("rsi"); assert.equal(p(100, { altitude: null }).on, false); assert.equal(p(1e12).on, false); assert.equal(p(null).on, false); });
  test("LANDED for five seconds, then the normal page, also through the take-off", () => {
    const p = run("mirai"), l = { landed: true }; assert.equal(p(20, {}, 0).on, true);
    assert.deepEqual(p(4, l, 1000), { on: true, landed: true, ft: 0 }); assert.equal(p(4, l, 5900).on, true); assert.equal(p(4, l, 6000).on, false); assert.equal(p(4, l, 60000).on, false);
    assert.equal(p(30, {}, 61000).on, false); assert.equal(p(1500, {}, 62000).on, false); // climbing away with the gear still down
    assert.equal(p(1500, { gear: "retracted" }, 63000).on, false); assert.equal(p(1500, {}, 64000).on, true); // gear up, then down again
  });
  test("ready again above the maker's height", () => { const p = run("anvil"); p(20, {}, 0); p(4, { landed: true }, 1); p(4, { landed: true }, 6000); assert.equal(p(2000, {}, 7000).on, false); p(3300, {}, 8000); assert.equal(p(2000, {}, 9000).on, true); });
  test("a parked ship doesn't bring it up; a bounce doesn't end it; another ship starts afresh", () => {
    let p = run("banu"); assert.equal(p(4, { landed: true }).on, false); assert.equal(p(30).on, false); assert.equal(p(900, { name: "B" }).on, true);
    p = run("banu"); p(20, {}, 0); p(4, { landed: true }, 1000); assert.equal(p(6, {}, 3000).on, true); assert.equal(p(4, { landed: true }, 7000).on, true); assert.equal(p(4, { landed: true }, 11900).on, true); assert.equal(p(4, { landed: true }, 12000).on, false);
  });
  test("a ship that doesn't report landing: standing still near the ground ends it; hovering in others doesn't", () => {
    let p = run("argo"); assert.equal(p(20, { landed: null }, 0).on, true); p(8, { landed: null, speed: 0 }, 1000); assert.equal(p(8, { landed: null, speed: 0 }, 6000).on, false);
    p = run("argo"); p(20, {}, 0); p(20, { speed: 0 }, 1000); assert.equal(p(20, { speed: 0 }, 90000).on, true);
  });
  test("every maker has a screen with the readings", () => {
    const ids = cfg.themes.map((t) => t.cockpit).filter((c) => c && c !== "drake").concat("std"); assert.equal(ids.length, 15);
    [false, true].forEach((m) => { U.set(m); ids.forEach((id) => {
      const h = L.html(id), k = L.MAKERS[id]; assert.ok(k, id); assert.equal(k.c.length, 4); assert.doesNotMatch(h, /undefined|NaN/, id);
      ["h", "sink", "name", "vtol", id === "rsi" || id === "misc" ? "gears" : "gearw"].concat(id === "kruger" ? [] : ["spd", "hdg"]).forEach((q) => { assert.equal(h.split('data-q="' + q + '"').length, 2, id + " " + q); });
    }); }); U.set(false);
  });
  test("the last 500 ft take the larger part of the graphic; colours", () => {
    assert.equal(L.part(0, 3000), 0); assert.equal(L.part(500, 3000), 0.6); assert.equal(L.part(500, 5000), 0.6); assert.equal(L.part(3000, 3000), 1); assert.equal(L.part(9000, 3000), 1);
    assert.deepEqual([2000, 499, 49].map((f) => L.stage(f, false)), [0, 1, 2]); assert.equal(L.stage(0, true), 3);
  });
  test("Drake's board and pixel ship", () => {
    [{ gear: "deployed" }, { gear: "deploying" }, { landed: true, gear: "deployed" }].forEach((l) => assert.equal(DK.landText(l).length, 20)); assert.equal(DK.landText({ gear: "deploying" }), "LANDING  GEAR MOVING");
    assert.equal(DK.landY(0) + 55, 210); assert.ok(DK.landY(3000) > 0); assert.ok(DK.landY(3000) < DK.landY(500));
  });
});
