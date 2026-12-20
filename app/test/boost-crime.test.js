"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const G = require("../renderer/gauge.js");
const CS = require("../renderer/crime.js");
const A = require("../src/adapter.js");

describe("Boost gauge", () => {
  test("adapter: boost 0-1 -> percent", () => {
    const v = A.adaptVehicle({ state: { flight: { instruments: { boost: { engaged: true, output: 0.8, reserves: 0.25, critical: false } } } } });
    assert.deepEqual(v.boost, { engaged: true, output: 80, reserves: 25, critical: false });
    assert.equal(A.adaptVehicle({ state: { flight: { instruments: { speed: 1 } } } }).boost, null);
  });
  test("segments light a whole step at a time", () => {
    assert.equal(G.boostLit(0), 0); assert.equal(G.boostLit(1), 1); assert.equal(G.boostLit(5), 1);
    assert.equal(G.boostLit(5.1), 2); assert.equal(G.boostLit(100), G.BOOST_N); assert.equal(G.boostLit(null), 0);
  });
  test("shown only while boost is in use", () => {
    assert.equal(G.boostShown({ engaged: false, output: 0, reserves: 100, critical: false }), false);
    assert.equal(G.boostShown(null), false);
    assert.equal(G.boostShown({ engaged: true, reserves: 100 }), true);
    assert.equal(G.boostShown({ engaged: false, reserves: 60 }), true);
    assert.equal(G.boostShown({ engaged: false, reserves: 100, critical: true }), true);
  });
  test("markup: lit segments, output line only while engaged, critical class", () => {
    const h = G.boostBar({ engaged: true, output: 50, reserves: 50, critical: false });
    assert.equal((h.match(/bst-lit/g) || []).length, 10);
    assert.equal((h.match(/class="bst-s[ "]/g) || []).length, G.BOOST_N);
    assert.match(h, /bst-out/); assert.match(h, /bst-on/);
    assert.doesNotMatch(G.boostBar({ engaged: false, output: 50, reserves: 50 }), /bst-out/);
    assert.match(G.boostBar({ reserves: 3, critical: true }), /bst-crit/);
    assert.match(G.boostBar(null), />--</);
  });
});

describe("CrimeStat badge", () => {
  test("adapter: crime_stat from the actor frame, null without one", () => {
    assert.equal(A.adapt({ actor: { state: { crime_stat: 3 } } }).crime, 3);
    assert.equal(A.adapt({ actor: { state: { crime_stat: 9 } } }).crime, 5);
    assert.equal(A.adapt({ game: {} }).crime, null);
  });
  test("levels and colours", () => {
    assert.equal(CS.badge(null), ""); assert.equal(CS.level(undefined), null);
    assert.match(CS.badge(0), /stroke="#000"/); // check mark
    assert.doesNotMatch(CS.badge(0), /cs-n/);
    assert.match(CS.badge(2), />2<\/text>/);
    assert.doesNotMatch(CS.badge(4), /cs-ring/);
    assert.match(CS.badge(5), /cs-ring/);
    assert.equal(CS.color(0), "#6fe0a0"); assert.equal(CS.color(4), CS.color(5));
  });
});

describe("Shield look and gear mark", () => {
  const G = require("../renderer/gauge.js");
  const { adapt } = require("../src/adapter.js");
  test("adapter: gear state from flight.state.gear", () => {
    const r = (g) => adapt({ vehicle: { state: { flight: { state: { gear: g } } } } }).ship.gear;
    assert.equal(r("VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED"), "deployed");
    assert.equal(r("VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING"), "retracting");
    assert.equal(r(1), "retracted");
  });
  test("gear mark: three wheels when down, blinking while moving, nothing when up", () => {
    const box = { x: 15, y: 15, w: 370, h: 370 };
    assert.equal((G.gearMark("deployed", box, 40).match(/g-gw/g) || []).length, 3);
    assert.match(G.gearMark("deploying", box, 40), /g-gear-move/);
    assert.equal(G.gearMark("retracted", box, 40), "");
    assert.match(G.svg({ hull: 80, gear: "deployed", shields: { front: 90, back: 90, left: 90, right: 90 } }), /g-gear"/);
  });
  test("shields: halo, arc and texture per face", () => {
    const s = G.svg({ hull: 80, shields: { front: 90, back: 40, left: null, right: null } });
    assert.equal((s.match(/g-sh-halo/g) || []).length, 2);
    assert.equal((s.match(/g-sh-rim/g) || []).length, 2);
    assert.equal((s.match(/g-sh-glint/g) || []).length, 4); // two half arcs per face, from the middle out
  });
});

describe("Stick shaker", () => {
  const { adapt } = require("../src/adapter.js");
  test("force_feedback.stick_shaker -> shaker 0-1; no frame with a game frame -> 0", () => {
    assert.equal(adapt({ force_feedback: { stick_shaker: 0.6 } }).shaker, 0.6);
    assert.equal(adapt({ force_feedback: { stick_shaker: 3 } }).shaker, 1);
    assert.equal(adapt({ game: { state: "GAME_STATE_IN_GAME" } }).shaker, 0);
    assert.equal("shaker" in adapt({ header: {} }), false);
  });
});
