"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../renderer/core.js");
const SC = require("../renderer/scanning.js");
const SY = require("../renderer/systems.js");
const A = require("../src/adapter.js");
const cfg = require("../config.json");

describe("Scanning mode", () => {
  test("button set has the ship set's shape, so pad indexes, keys and chords stay the same", () => {
    const b = C.defaultButtons();
    for (const e of b.ORDER) assert.equal(b.SCANNING[e].length, b.OSB[e].length, e);
    assert.deepEqual(b.SCANNING.L.map((o) => o.l), b.OSB.L.map((o) => o.l));
    assert.deepEqual(b.SCANNING.G.map((o) => o.l), b.OSB.G.map((o) => o.l));
    assert.equal(b.SCANNING.B[2].l, "Menu");
    // Kept as close to the ship set as possible (user 2026-12-20): only five buttons differ.
    const diff = [];
    for (const e of b.ORDER) b.SCANNING[e].forEach((o, i) => { if (o.l !== b.OSB[e][i].l) diff.push(o.l); });
    assert.deepEqual(diff.sort(), ["Focus down", "Focus up", "Night vis", "Ping", "Scan"]);
  });
  test("every scanning-only command is mapped to a real game action in config.json", () => {
    const b = C.defaultButtons();
    const ship = new Set(C.flattenButtons(b.ORDER, b.OSB).map((o) => o.cmd)); // shared with the ship set: as there (Accept has no action yet)
    const actions = require("../data/actions.json");
    const names = new Set((Array.isArray(actions) ? actions : actions.actions).map((a) => a.action_name));
    for (const e of ["T", "R", "B"]) for (const o of b.SCANNING[e]) {
      if (!o.cmd || ship.has(o.cmd)) continue;
      const a = cfg.actions[o.cmd];
      assert.ok(a, o.cmd + " has no action");
      if (a === "game") continue;
      assert.ok(names.has(typeof a === "string" ? a : a.action), o.cmd + " -> " + a + " is not a game action");
    }
  });
  test("sensor state: power, RADR lamp, unknown", () => {
    assert.equal(SC.sensorsOn({ power: { sensors: false } }, { radar: 1 }), false);
    assert.equal(SC.sensorsOn({}, { radar: 1 }), true);
    assert.equal(SC.sensorsOn({}, {}), null);
    assert.equal(SC.sensorState(true, "nominal").t, "Online");
    assert.equal(SC.sensorState(true, "minor_on").t, "Degraded");
    assert.equal(SC.sensorState(true, "major_flashing").t, "Fault");
    assert.equal(SC.sensorState(false, "major_on").t, "Offline");
    assert.equal(SC.sensorState(null, "").t, "--");
  });
  test("page: banner, sensors, threat lamps, countermeasures, flight, vessel", () => {
    const ship = { speed: 12.34, heading: 370, hull: 40, shields: { front: 80, back: 60, left: null, right: null },
      master: { mode: "scm", spooled: true }, qt: { state: "idle" }, power: { sensors: true }, ann: { radr: "nominal", misl: "major_flashing" } };
    const p = SC.page(ship, { nv: 1 }, { cm: { decoy: 3, noise: 0 } }, { lamp: SY.lamp }, 1000);
    assert.equal(p.sub, "Scanning mode"); assert.equal(p.g, "auto 1fr 1fr");
    assert.match(p.html, />Scanning</); assert.match(p.html, /sc-big sc-ok">Online/);
    assert.match(p.html, /Night vision<\/span><b><span class="sc-on">On/);
    assert.equal((p.html.match(/class="lp/g) || []).length, SC.LAMPS.length);
    assert.match(p.html, /Decoys<\/span><b><span class="rf-warn">3/); assert.match(p.html, /Noise<\/span><b><span class="rf-bad">0/);
    assert.match(p.html, /12\.3<span class="unit">m\/s/); assert.match(p.html, /10\u00B0/); assert.match(p.html, />SCM</); assert.match(p.html, />Ready</);
    assert.match(p.html, /sc-hull warn/); assert.match(p.html, /animation-delay:-1\.00s/);
  });
  test("page: no data shows dashes, not zeros", () => {
    const p = SC.page({}, {}, null, {});
    assert.match(p.html, /sc-big sc-none">--/); assert.doesNotMatch(p.html, /NaN|undefined/);
  });
  test("adapter: night vision from flight.settings.flight_light_amplification", () => {
    const sys = A.adaptSys;
    assert.equal(sys({ state: { flight: { settings: { flight_light_amplification: true } } } }).nv, 1);
    assert.equal(sys({ state: { flight: { settings: { flight_light_amplification: false } } } }).nv, 0);
    assert.equal(sys({ state: { flight: { settings: {} } } }).nv, undefined); // left out: the button keeps its state
  });
});
