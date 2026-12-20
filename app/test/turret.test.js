"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../renderer/core.js");
const TU = require("../renderer/turret.js");
const WP = require("../renderer/weapons.js");
const SY = require("../renderer/systems.js");
const A = require("../src/adapter.js");
const cfg = require("../config.json");

describe("Turret mode", () => {
  test("button set: the ship set with only Night vis, Gimbal and Lead/lag changed", () => {
    const b = C.defaultButtons(), diff = [];
    for (const e of b.ORDER) {
      assert.equal(b.TURRET[e].length, b.OSB[e].length, e);
      b.TURRET[e].forEach((o, i) => { if (o.l !== b.OSB[e][i].l) diff.push(o.l); });
    }
    assert.deepEqual(diff.sort(), ["Gimbal", "Lead/lag", "Night vis"]);
  });
  test("every turret-only command is mapped to a real game action", () => {
    const b = C.defaultButtons();
    const ship = new Set(C.flattenButtons(b.ORDER, b.OSB).map((o) => o.cmd));
    const actions = require("../data/actions.json");
    const names = new Set((Array.isArray(actions) ? actions : actions.actions).map((a) => a.action_name));
    for (const o of C.flattenButtons(b.ORDER, b.TURRET)) {
      if (!o.cmd || ship.has(o.cmd)) continue;
      assert.ok(names.has(cfg.actions[o.cmd]), o.cmd + " -> " + cfg.actions[o.cmd]);
    }
  });
  test("page: guns grouped with status, settings, shield ring, lamps", () => {
    const wpn = { weapons: [{ name: "BEHR_BallisticGatling_S3_1", powered: true, ready: true, inPreset: true }, { name: "BEHR_BallisticGatling_S3_2", powered: true, ready: true, inPreset: true },
      { name: "KLWE_LaserRepeater_S3_1", powered: true, ready: false, inPreset: true }], cm: { decoy: 4, noise: 2 }, settings: { gimbalsLocked: false, staggered: true, lagPips: true } };
    const p = TU.page({ hull: 42, shields: { front: 80, back: 20, left: null, right: 60 }, ann: { hit: "major_flashing" } }, wpn, { nv: true }, { groups: WP.groups, lamp: SY.lamp });
    assert.equal(p.sub, "Turret mode"); assert.match(p.html, />Turret</);
    assert.match(p.html, /2×<\/i>Ballistic Gatling/); assert.match(p.html, /tu-ready">Ready/); assert.match(p.html, /tu-notready">Charging/);
    assert.match(p.html, /Gimbals<\/span><b><span class="sc-off">Free/); assert.match(p.html, /Pips<\/span><b>Lag/);
    assert.equal((p.html.match(/class="tu-arc/g) || []).length, 3); // no left face: no arc
    assert.match(p.html, /tu-arc bad/); assert.match(p.html, /tu-hull warn">42%/);
    assert.equal((p.html.match(/class="lp/g) || []).length, 3);
  });
  test("page: no weapons, no data", () => {
    const p = TU.page({}, null, {}, { groups: WP.groups, lamp: SY.lamp });
    assert.match(p.html, /No turret guns reported/); assert.doesNotMatch(p.html, /NaN|undefined/);
  });
  test("adapter: gimbal, lead/lag and turret night vision button states", () => {
    const out = A.adapt({ weapons: { weapons: [], settings: { gimbals_locked: true, use_lag_pips: false, staggered_fire: false } }, turret: { light_amplification: true } });
    assert.equal(out.sys.gimbal, 1); assert.equal(out.sys.lag, 0); assert.equal(out.sys.nv, 1);
  });
});

describe("Which ships get which operator page", () => {
  const lists = require("../config.json").opShips;
  const ok = (m, name, className) => C.opShipOk(m, { name, className: className || "" }, lists);
  test("refuel: only Starfarer and Starlite", () => {
    assert.ok(ok("refuel", "MISC Starfarer Gemini")); assert.ok(ok("refuel", "", "MISC_Starfarer"));
    assert.ok(ok("refuel", "Starlite"));
    assert.ok(!ok("refuel", "Zeus Mk II CL")); assert.ok(!ok("refuel", "Freelancer"));
  });
  test("mining and salvage: their own ships, the Hyun in both", () => {
    assert.ok(ok("mining", "Argo MOLE Carbon Edition")); assert.ok(ok("mining", "", "DRAK_Golem")); assert.ok(ok("mining", "MISC Prospector"));
    assert.ok(!ok("mining", "Drake Vulture")); assert.ok(!ok("salvage", "MISC Prospector"));
    assert.ok(ok("salvage", "Aegis Reclaimer")); assert.ok(ok("salvage", "RSI Salvation"));
    assert.ok(ok("mining", "Gatac Hyun")); assert.ok(ok("salvage", "Gatac Hyun"));
  });
  test("a mode with no list has no ship limit", () => {
    assert.ok(ok("scanning", "Zeus Mk II CL"));
  });
  test("adapter: in a turret only while the turret frame is sent", () => {
    assert.equal(A.adapt({ turret: { light_amplification: false }, actor: {} }).inTurret, true);
    assert.equal(A.adapt({ vehicle: {}, actor: {} }).inTurret, false);
    assert.equal(A.adapt({ game: {} }).inTurret, undefined);
  });
});
