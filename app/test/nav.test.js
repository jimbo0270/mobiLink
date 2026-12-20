"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const NV = require("../renderer/nav.js");
const A = require("../src/adapter.js");

describe("Navigation page", () => {
  test("adapter: quantum destination, ETA, distance and landed", () => {
    const v = A.adaptVehicle({ state: { flight: { state: { is_landed: true } }, quantum_travel: {
      state: "QUANTUM_TRAVEL_STATE_TRAVELING", spool_ratio: 1, calibration_ratio: 1,
      destination: { id: "x", display_name: "Everus Harbor" }, eta_seconds: 95, remaining_distance_m: 1.85e10 } } });
    assert.equal(v.qt.state, "traveling"); assert.equal(v.qt.dest, "Everus Harbor");
    assert.equal(v.qt.eta, 95); assert.equal(v.qt.dist, 1.85e10); assert.equal(v.landed, true);
    const idle = A.adaptVehicle({ state: { quantum_travel: { state: "QUANTUM_TRAVEL_STATE_IDLE" } } });
    assert.equal(idle.qt.dest, null); assert.equal(idle.qt.eta, null); assert.equal(idle.qt.dist, null);
  });
  test("adapter: location", () => {
    const a = A.adaptActor({ state: { location: { hierarchy: [{ id: "a", display_name: "Stanton System" }, { id: "b", display_name: "ArcCorp" }, { id: "c", display_name: "Area18" }],
      jurisdiction: { id: "j", display_name: "ArcCorp" }, armistice_zone: true } } });
    assert.deepEqual(a.location, { path: ["Stanton System", "ArcCorp", "Area18"], jurisdiction: "ArcCorp", armistice: true });
  });
  test("formats", () => {
    assert.match(NV.dist(350), /^350/); assert.match(NV.dist(45000), /^45\.0.*km/); assert.match(NV.dist(2.1e8), /^210.*Mm/);
    assert.match(NV.dist(1.85e10), /^18\.5.*Gm/); assert.equal(NV.dist(null), "--");
    assert.equal(NV.eta(95), "1:35"); assert.equal(NV.eta(3725), "1:02:05"); assert.equal(NV.eta(undefined), "--");
    assert.match(NV.heading(261), /^261°.*W/);
  });
  test("page with live-shaped data and with nothing", () => {
    const h = NV.page({ qt: { state: "traveling", dest: "Everus <Harbor>", eta: 95, dist: 2e9, spool: 1, calibration: 1 }, heading: 90, altitude: 1200, radarAlt: 300, vsi: -5, landed: false },
      { gear: 1, vtol: 0 }, { location: { path: ["Stanton System", "Stanton", "Hurston", "Lorville"], jurisdiction: "Hurston Dynamics", armistice: true } });
    assert.equal(h.sub, "QT: Traveling");
    assert.match(h.html, /Everus &lt;Harbor&gt;/); assert.match(h.html, /1:35/); assert.match(h.html, /Lorville/);
    assert.match(h.html, /Stanton › Hurston/); assert.doesNotMatch(h.html, /Stanton System ›/);
    assert.match(h.html, /nv-t on">GEAR/); assert.match(h.html, /ARMISTICE ZONE/); assert.match(h.html, /nv-dn/);
    const e = NV.page();
    assert.ok(!/NaN|undefined|null/.test(e.html)); assert.match(e.html, /No destination/); assert.match(e.html, /Unknown/);
  });
});

describe("Weapons and Systems pages", () => {
  const WP = require("../renderer/weapons.js");
  const SY = require("../renderer/systems.js");
  const C = require("../renderer/core.js");
  test("weapon names from item codes", () => {
    assert.deepEqual(WP.weaponName("AMRS_LaserCannon_S4_902136619805"), { maker: "Amon & Reese", name: "Laser Cannon", size: "S4" });
    assert.deepEqual(WP.weaponName("Krig_BallisticGatling_Bespoke_S4_902047184171"), { maker: "Kruger", name: "Ballistic Gatling Bespoke", size: "S4" });
    assert.equal(WP.weaponName("CF-227 Badger Laser Repeater").name, "CF-227 Badger Laser Repeater");
  });
  test("adapter: weapons frame", () => {
    const r = A.adapt({ weapons: { preset_name: "", preset_index: 0, settings: { gimbals_locked: true, staggered_fire: false },
      weapons: [{ name: "A_B_S1_123456", is_powered: true, ready_to_fire: false, contained_in_preset: true }],
      countermeasures: [{ type: "COUNTERMEASURE_TYPE_DECOY", amount: 25 }, { type: "COUNTERMEASURE_TYPE_NOISE", amount: 10 }] } });
    assert.deepEqual(r.wpn.cm, { decoy: 25, noise: 10 });
    assert.equal(r.wpn.settings.gimbalsLocked, true); assert.equal(r.wpn.weapons[0].ready, false); assert.equal(r.sys.stgr, 0);
  });
  test("weapons page groups identical weapons and shows state", () => {
    const w = { preset: "", presetIndex: 1, weapons: [{ name: "AMRS_LaserCannon_S4_1", powered: true, ready: true, inPreset: true }, { name: "AMRS_LaserCannon_S4_2", powered: true, ready: false, inPreset: true },
      { name: "GATS_BallisticGatling_S2_3", powered: false, ready: false, inPreset: false }], cm: { decoy: 0, noise: 4 }, settings: { gimbalsLocked: true } };
    const h = WP.page(w, { wpn: 1 }, { ann: { wpn: "nominal", misl: "major_flashing" } });
    assert.equal(h.sub, "Group 2");
    assert.match(h.html, /2×<\/i>Laser Cannon/); assert.match(h.html, /1 of 2 ready/); assert.match(h.html, /not in group/);
    assert.match(h.html, /lp-bad lp-flash">MISL/); assert.match(h.html, /fc i-on">GIMBAL LOCK/);
    assert.match(WP.page(null).html, /No weapon controls/);
    assert.ok(!/NaN|undefined|null/.test(WP.page(null).html));
  });
  test("systems page: power switches, annunciators, pilot", () => {
    const h = SY.page({ power: { powerplants: true, engines: true, coolers: false }, ann: { cool: "off", shld: "minor_on", hit: "major_flashing" } }, { vitals: { health: 80, oxygen: 20 } });
    assert.equal(h.sub, "2 of 3 systems on · 2 cautions");
    assert.match(h.html, /lp-warn">SHLD/); assert.match(h.html, /lp-off">COOL/); assert.match(h.html, /sy-bad">20%/);
    assert.equal(SY.page().sub, "No power data");
  });
  test("complementary colour", () => {
    assert.equal(C.complement("#4fd1e8"), "#e8664f");
    assert.match(C.complement("#1cd475"), /^#[0-9a-f]{6}$/); assert.equal(C.complement("bad"), "#ff9f43");
  });
});
