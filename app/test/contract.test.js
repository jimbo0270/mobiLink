"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const CT = require("../renderer/contract.js");
const G = require("../renderer/gauge.js");
const A = require("../src/adapter.js");

describe("Contract page, crew role, G-meter, air density", () => {
  test("adapter: contract details, kept when a response has none, cleared when untracked", () => {
    const st = (tc) => A.adapt({ actor: { state: { tracked_contract: tc } } }).actor;
    const a = st({ revision: 2, details: { contract_id: "c1", title: "Deliver", giver_name: "Covalex", current_objective: { text: "Go" },
      objectives_completed: 1, objectives_total: 3, ends_at_unix_ms: 1000 } });
    assert.deepEqual(a.contract, { revision: 2, id: "c1", title: "Deliver", giver: "Covalex", objective: "Go", done: 1, total: 3, endsAt: 1000 });
    assert.equal("contract" in st({ revision: 2 }), false); // details not resent: keep the last ones
    assert.equal(A.adapt({ actor: { state: {} } }).actor.contract, null);
  });
  test("adapter: crew role, operator mode, wallet, G-meter, density", () => {
    const o = A.adapt({ actor: { state: { crew_role: "ACTOR_CREW_ROLE_GUNNER", operator_mode: "ACTOR_OPERATOR_MODE_SALVAGE", uec_balance: 5 } },
      vehicle: { state: { flight: { instruments: { g_meter: { current: 1.0003, max: 40.67 }, atmospheric_density: 1.2 } } } } });
    assert.equal(o.actor.crewRole, "gunner"); assert.equal(o.actor.opMode, "salvage"); assert.equal(o.actor.uec, 5);
    assert.deepEqual(o.ship.g, { current: 1.0003, peak: 40.67 }); assert.equal(o.ship.density, 1.2);
    assert.equal(A.adapt({ actor: { state: { crew_role: "ACTOR_CREW_ROLE_UNSPECIFIED" } } }).actor.crewRole, "");
  });
  test("time left", () => {
    assert.equal(CT.timeLeft(null, 0).text, "No time limit");
    assert.equal(CT.timeLeft(1000, 2000).text, "Expired");
    assert.deepEqual(CT.timeLeft(65000, 0), { text: "1:05", cls: "bad" });
    assert.equal(CT.timeLeft(5 * 60000, 0).cls, "warn");
    assert.equal(CT.timeLeft(3723000, 0).text, "1:02:03");
    assert.equal(CT.timeLeft(2 * 86400000 + 4 * 3600000, 0).text, "2d 4h");
  });
  test("page: contract, no contract, escaping", () => {
    const p = CT.page({ title: "A <b>", giver: "G", objective: "Obj", done: 2, total: 4, endsAt: null }, 1234567, 0);
    assert.match(p.html, /A &lt;b&gt;/); assert.match(p.html, /1,234,567/);
    assert.equal((p.html.match(/<i class="f">/g) || []).length, 2);
    assert.match(CT.page(null, null, 0).html, /No contract tracked/);
  });
  test("G-meter: zones, text, peak pinned to the scale", () => {
    assert.equal(G.gZone(1), "ok"); assert.equal(G.gZone(6), "warn"); assert.equal(G.gZone(-9.5), "bad");
    assert.equal(G.gText(1.0003), "1.0"); assert.equal(G.gText(40.67), "41");
    const h = G.gBar({ current: 1, peak: 40.67 });
    assert.match(h, /gm-pk/); assert.match(h, /PEAK 41/);
  });
  test("altitude gauge shows air density", () => {
    assert.match(G.altTape(1000, 900, 0, 1.2), /1\.20/);
    assert.match(G.altTape(1000, 900, 0, null), /AIR <\/tspan>--/);
  });
});
