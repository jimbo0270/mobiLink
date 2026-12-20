"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const RF = require("../renderer/refuel.js");
const SY = require("../renderer/systems.js");

describe("Refuel mode", () => {
  test("fuel rate: % per minute from the last 20 s, needs 3 s of readings, cleared by a missing reading", () => {
    const r = RF.createRate();
    r.push(0, 50); r.push(2000, 50.1); assert.equal(r.rate(), null);
    r.push(6000, 50.6); assert.ok(Math.abs(r.rate() - 6) < 1e-9); // 0.6 % in 6 s = 6 %/min
    r.push(30000, 53); assert.ok(Math.abs(r.rate() - (53 - 50.6) / 24000 * 60000) < 1e-9); // old samples dropped
    r.push(31000, null); assert.equal(r.rate(), null);
    r.push(32000, 40); r.push(36000, 40.4); r.push(36500, 70); assert.equal(r.rate(), null); // sudden jump: start over
  });
  test("trend text: filling, draining, steady, measuring", () => {
    assert.equal(RF.trend(40, 6).eta, "Full in 10:00");
    assert.equal(RF.trend(30, -15).eta, "Empty in 2:00");
    assert.equal(RF.trend(30, 0.01).rate, "Steady");
    assert.equal(RF.trend(30, null).rate, "Measuring");
    assert.equal(RF.trend(null, 5).rate, "--");
    assert.equal(RF.dur(3723), "1:02:03"); assert.equal(RF.dur(12), "12 s");
  });
  test("page: banner, both tanks, station keeping, lamps", () => {
    const p = RF.page({ fuel: 80, qfuel: 20, speed: 0.42, vsi: -0.1, heading: 12, hull: 90, shields: { front: 50, back: 50, left: null, right: null }, ann: {} },
      { fuel: -3, qfuel: 6 }, { lamp: SY.lamp });
    assert.match(p.html, />Refuel</); assert.match(p.html, /Hydrogen/); assert.match(p.html, /Quantum/);
    assert.match(p.html, /rf-down/); assert.match(p.html, /rf-up/); assert.match(p.html, /rf-fill bad/);
    assert.match(p.html, /0\.4<span class="unit">m\/s/);
    assert.equal((p.html.match(/class="lp/g) || []).length, RF.LAMPS.length);
  });
});

describe("Ship page while being refuelled", () => {
  test("fill row only while a tank is clearly filling", () => {
    assert.equal(RF.fillRow("Fill H2", 40, null), "");
    assert.equal(RF.fillRow("Fill H2", 40, -3), "");
    assert.equal(RF.fillRow("Fill H2", 40, 0.2), ""); // noise, not a transfer
    assert.equal(RF.fillRow("Fill H2", null, 6), "");
    const r = RF.fillRow("Fill H2", 40, 6);
    assert.match(r, /Fill H2/); assert.match(r, /▲ 6\.0<span class="unit">%\/min/); assert.match(r, /Full 10:00/);
  });
});
