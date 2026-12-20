"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../renderer/core.js");
const MN = require("../renderer/mining.js");
const G = require("../renderer/gauge.js");
const SY = require("../renderer/systems.js");
const cfg = require("../config.json");

describe("Mining mode", () => {
  test("button set has the ship set's shape, so pad indexes, keys and chords stay the same", () => {
    const b = C.defaultButtons();
    for (const e of b.ORDER) assert.equal(b.MINING[e].length, b.OSB[e].length, e);
    assert.deepEqual(b.MINING.L.map((o) => o.l), b.OSB.L.map((o) => o.l));
    assert.ok(b.MINING.B.find((o) => o.l === "Jettison").arm, "jettison needs two presses");
  });
  test("every mining and salvage command is mapped to a game action in config.json", () => {
    const b = C.defaultButtons();
    for (const set of ["MINING", "SALVAGE"]) {
    const actions = require("../data/actions.json");
    const names = new Set((Array.isArray(actions) ? actions : actions.actions).map((a) => a.action_name));
    for (const e of ["T", "R", "B"]) for (const o of b[set][e]) {
      if (!o.cmd) continue;
      const a = cfg.actions[o.cmd];
      assert.ok(a, o.cmd + " has no action");
      if (a === "game") continue; // bound in the game's own keybindings (laser power: no action exists)
      assert.ok(names.has(typeof a === "string" ? a : a.action), o.cmd + " -> " + a + " is not a game action");
    }
    }
  });
  test("salvage: same shape as the ship set, spacing chord toggles the axis", () => {
    const b = C.defaultButtons();
    for (const e of b.ORDER) assert.equal(b.SALVAGE[e].length, b.OSB[e].length, e);
    const ch = cfg.chords.find((c) => c.k.includes("Spacing up"));
    assert.deepEqual(ch.k, ["Spacing up", "Spacing down"]);
    assert.equal(cfg.actions[ch.cmd], "v_salvage_toggle_beam_spacing_axis");
    const p = MN.page({}, { gBar: G.gBar, lamp: SY.lamp }, "salvage");
    assert.match(p.html, />Salvage</); assert.equal(p.sub, "Salvage mode");
  });
  test("page: station keeping, hull, G-meter, lamps", () => {
    const deps = { gBar: G.gBar, lamp: SY.lamp };
    const p = MN.page({ speed: 0.43, vsi: -0.2, radarAlt: 12, heading: 90, hull: 40, shields: { front: 80, back: 60, left: null, right: null },
      g: { current: 1, peak: 2 }, fuel: 70, qfuel: 50, ann: { hit: "major_flashing" } }, deps);
    assert.doesNotMatch(p.html, /Mining head/); // not in the stream (checked live 2026-12-20)
    assert.match(p.html, /0\.4<span class="unit">m\/s/);
    assert.match(p.html, /▼/); assert.match(p.html, /gm-svg/); assert.match(p.html, /mn-big warn/);
    assert.equal((p.html.match(/class="lp/g) || []).length, MN.LAMPS.length);
    assert.equal(p.g, "auto 1fr auto auto"); assert.match(p.html, /mn-banner/);
    assert.equal(MN.shieldLevel({ front: 80, back: 60, left: null, right: null }), 70);
    // Live, Gatac Hyun: radar altitude is huge in space.
    assert.equal(MN.feet(3.4e11), "--"); assert.match(MN.feet(12), /^39/);
  });
});
