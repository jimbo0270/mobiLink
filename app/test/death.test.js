"use strict";
// Death screen (user 2026-12-19): death detection in the adapter, and the screen's markup.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../src/adapter.js");
const D = require("../renderer/death.js");

const ev = (...types) => ({ events: { events: types.map((type) => ({ type })) } });

describe("death detection", () => {
  test("death event -> dead; respawn or spawn event -> alive; last event wins", () => {
    assert.equal(A.adapt(ev("GAME_EVENT_TYPE_ACTOR_DEAD")).dead, true);
    assert.equal(A.adapt(ev("GAME_EVENT_TYPE_ACTOR_RESPAWN")).dead, false);
    assert.equal(A.adapt(ev("GAME_EVENT_TYPE_ACTOR_SPAWN")).dead, false);
    assert.equal(A.adapt(ev("GAME_EVENT_TYPE_ACTOR_DEAD", "GAME_EVENT_TYPE_ACTOR_RESPAWN")).dead, false);
    assert.equal(A.adapt(ev(2)).dead, true); // numbers work too
  });
  test("other events, or nothing new: no change", () => {
    assert.equal(A.adapt(ev("GAME_EVENT_TYPE_ACTOR_ENTER_SEAT", "GAME_EVENT_TYPE_ACTOR_DOWNED")).dead, undefined);
    assert.equal(A.adapt({ actor: { vitals: { health: { current: 80, max: 100 } } } }).dead, undefined); // health never clears it
  });
  test("health at 0 counts as dead; the front-end menu clears it", () => {
    assert.equal(A.adapt({ actor: { vitals: { health: { current: 0, max: 100 } } } }).dead, true);
    assert.equal(A.adapt({ game: { state: "GAME_STATE_FRONT_END" } }).dead, false);
    assert.equal(A.adapt({ game: { state: "GAME_STATE_IN_GAME" } }).dead, undefined);
  });
});

describe("death screen", () => {
  test("has the logo, the ghosted skull, the messages and the Echo transfer", () => {
    const h = D.html();
    for (const s of ["dx-rod", "dx-snake", "dx-skull", "Fatal event detected", "Source terminated", "Quantum-entangled link initiated",
      "Ibrahim Sphere", "Echo transfer", "Echo received", "Awaiting regeneration", "animateMotion"]) assert.ok(h.includes(s), s);
    assert.ok(!/NaN|undefined/.test(h));
  });
  test("transfer percent: 0 before it starts, 100 at the end, rising in between", () => {
    const { start, end } = D.TRANSFER;
    assert.equal(D.percentAt(0), 0);
    assert.equal(D.percentAt(start), 0);
    assert.equal(D.percentAt(end), 100);
    assert.equal(D.percentAt(end + 5000), 100);
    let last = 0;
    for (let t = start; t <= end; t += 250) { const p = D.percentAt(t); assert.ok(p >= last); last = p; }
  });
});

describe("respawn without a respawn event (seen live 2026-12-19)", () => {
  const { createLifeTracker } = require("../src/life.js");
  const actor = (current) => ({ actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_ON_FOOT" }, vitals: { health: { current, max: 100 } } } });
  const run = (step, resp) => step(A.adapt(resp), resp).dead;

  test("death event, health 0, then health back: alive again", () => {
    const step = createLifeTracker();
    assert.equal(run(step, { ...actor(0), ...ev("GAME_EVENT_TYPE_ACTOR_DEAD") }), true);
    assert.equal(run(step, actor(0)), true);
    assert.equal(run(step, actor(100)), false);
    assert.equal(run(step, actor(100)), undefined); // nothing more to say
  });
  test("a stale health just after the death doesn't clear it; the actor frame going away arms it too", () => {
    const step = createLifeTracker();
    assert.equal(run(step, { ...actor(80), ...ev("GAME_EVENT_TYPE_ACTOR_DEAD") }), true);
    assert.equal(run(step, actor(80)), undefined); // still dead on screen (no change sent)
    assert.equal(run(step, { game: { state: "GAME_STATE_IN_GAME" } }), undefined); // no actor: armed
    assert.equal(run(step, actor(100)), false);
  });
  test("a respawn event still works, and logs what it sees while dead", () => {
    const seen = [], step = createLifeTracker({ log: (t) => seen.push(t) });
    run(step, { ...actor(0), ...ev("GAME_EVENT_TYPE_ACTOR_DEAD") });
    assert.equal(run(step, ev("GAME_EVENT_TYPE_ACTOR_RESPAWN")), false);
    assert.ok(seen.some((t) => /While dead: actor yes, health 0/.test(t)));
  });
});
