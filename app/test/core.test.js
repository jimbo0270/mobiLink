"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const C = require("../renderer/core.js");
const { loadConfig } = require("../src/config.js");

const shipped = loadConfig(path.join(__dirname, "..", "config.json"));

describe("merge (telemetry updates)", () => {
  test("merges nested objects without losing other fields", () => {
    const s = { ship: { name: "A", fuel: 50, shields: { front: 100, back: 100 } } };
    C.merge(s, { ship: { fuel: 40, shields: { front: 20 } } });
    assert.deepEqual(s, { ship: { name: "A", fuel: 40, shields: { front: 20, back: 100 } } });
  });

  test("replaces arrays instead of merging them", () => {
    const s = { wpn: { list: [1, 2, 3] } };
    C.merge(s, { wpn: { list: [9] } });
    assert.deepEqual(s.wpn.list, [9]);
  });

  test("adds new sections and replaces a value with an object", () => {
    const s = { a: 5 };
    C.merge(s, { a: { b: 1 }, game: { state: "in_game" } });
    assert.deepEqual(s, { a: { b: 1 }, game: { state: "in_game" } });
  });

  test("keeps zero, false and empty text from the update", () => {
    const s = { v: { speed: 100, landed: true, name: "X" } };
    C.merge(s, { v: { speed: 0, landed: false, name: "" } });
    assert.deepEqual(s.v, { speed: 0, landed: false, name: "" });
  });

  test("ignores __proto__ keys", () => {
    const s = {};
    C.merge(s, JSON.parse('{"__proto__": {"polluted": true}}'));
    assert.equal({}.polluted, undefined);
    assert.equal(s.polluted, undefined);
  });
});

describe("themeFor (manufacturer colours)", () => {
  const themes = shipped.themes;
  const id = (s) => C.themeFor(themes, s).id;

  test("every manufacturer in the demo list gets its own theme", () => {
    const cases = {
      "Roberts Space Industries": "rsi", "Anvil Aerospace": "anvil", "Aegis Dynamics": "aegis", "Drake Interplanetary": "drake",
      "MISC": "misc", "Origin Jumpworks": "origin", "Crusader Industries": "crusader", "Mirai": "mirai", "Argo Astronautics": "argo",
      "Esperia": "esperia", "Consolidated Outland": "co", "Kruger Intergalactic": "kruger", "Gatac Manufacture": "gatac",
      "Grey's Market": "greys", "Aopoa": "aopoa", "Banu": "banu",
      "Tumbril Land Systems": "tumbril", "Greycat Industrial": "greycat", "Greys Market": "greys", "GRIN_ROC": "greycat", "TMBL_Cyclone": "tumbril"
    };
    for (const [name, want] of Object.entries(cases)) assert.equal(id(name), want, name);
  });

  test("matching ignores case", () => {
    assert.equal(id("DRAKE INTERPLANETARY"), "drake");
    assert.equal(id("rsi"), "rsi");
  });

  test("RSI matches only as a whole word", () => {
    assert.equal(id("RSI Zeus"), "rsi");
    assert.equal(id("Versitile"), "default");
  });

  test("unknown or missing names use the default theme", () => {
    assert.equal(id("Unknown Corp"), "default");
    assert.equal(id(""), "default");
    assert.equal(id(undefined), "default");
  });

  test("a bad pattern is skipped instead of crashing", () => {
    const t = [{ id: "default" }, { id: "bad", match: "(" }, { id: "ok", match: "drake" }];
    assert.equal(C.themeFor(t, "Drake").id, "ok");
  });
});

describe("button numbers (Gamepad API)", () => {
  const b = C.defaultButtons();
  const all = C.flattenButtons(b.ORDER, b.OSB);

  test("there are 21 buttons, with a keyboard key each", () => {
    assert.equal(all.length, 21);
    assert.equal(b.KEYS.length, 21);
  });

  test("the shipped button numbers map every button once, counting from 0", () => {
    const { map, problems } = C.buildPadMap(b.ORDER, b.OSB, shipped.pad.buttons, shipped.pad.base);
    assert.deepEqual(problems, []);
    assert.equal(Object.keys(map).length, 21);
    const at = (n) => all[map[n - 1]].l;
    assert.equal(at(20), "Flt rdy");
    assert.equal(at(16), "ATC");
    assert.equal(at(15), "Gear");
    assert.equal(at(6), "Stgr");
    assert.equal(at(8), "Menu");
    assert.equal(at(1), "Wpn up");
    assert.equal(at(26), "Shld down");
  });

  test("base 0 uses the numbers as they are", () => {
    const { map } = C.buildPadMap(b.ORDER, b.OSB, shipped.pad.buttons, 0);
    assert.equal(all[map[26]].l, "Shld down");
  });

  test("reports duplicate and missing numbers", () => {
    const nums = structuredClone(shipped.pad.buttons);
    nums.R[0] = 20;
    nums.G = [];
    const { problems } = C.buildPadMap(b.ORDER, b.OSB, nums, 1);
    assert.ok(problems.some((p) => p.includes("used twice")));
    assert.ok(problems.some((p) => p.includes("Edge G")));
  });
});

describe("chords", () => {
  const b = C.defaultButtons();
  const all = C.flattenButtons(b.ORDER, b.OSB);
  const btn = (l) => all.find((o) => o.l === l);

  // Each test gets fake timers, so 80 ms passes instantly and exactly.
  function setup(t, chords = shipped.chords, chordMs = shipped.chordMs) {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const log = [];
    let blocked = false;
    const input = C.createChordInput({
      chords, chordMs,
      onPress: (o) => log.push("press " + o.l),
      onChord: (c) => log.push("chord " + c.cmd),
      isBlocked: () => blocked
    });
    return { input: input.input, log, block: (v) => { blocked = v; }, tick: (ms) => t.mock.timers.tick(ms) };
  }

  test("the shipped chords all use real button labels", () => {
    // Labels from every seated button set: the salvage spacing chord only exists on the salvage set.
    const sets = C.defaultButtons(), labels = [];
    for (const k of ["OSB", "GROUND", "MINING", "SALVAGE"]) for (const o of C.flattenButtons(sets.ORDER, sets[k])) labels.push(o.l);
    assert.deepEqual(C.validateChords(shipped.chords, labels), []);
  });

  test("a typo in a chord label is reported", () => {
    const bad = [{ k: ["Wpn up", "Wpn dwn"], n: "x", cmd: "x" }];
    assert.equal(C.validateChords(bad, all.map((o) => o.l)).length, 1);
  });

  test("buttons outside any chord fire at once", (t) => {
    const s = setup(t);
    s.input(btn("Gear"));
    assert.deepEqual(s.log, ["press Gear"]);
  });

  test("a chord button waits for the chord window, then fires as a single press", (t) => {
    const s = setup(t);
    s.input(btn("Wpn up"));
    s.tick(79);
    assert.deepEqual(s.log, []);
    s.tick(1);
    assert.deepEqual(s.log, ["press Wpn up"]);
  });

  test("up and down together run the toggle, in either order, and no single press", (t) => {
    const s = setup(t);
    s.input(btn("Eng up"));
    s.tick(10);
    s.input(btn("Eng down"));
    s.input(btn("Shld down"));
    s.tick(5);
    s.input(btn("Shld up"));
    s.tick(500);
    assert.deepEqual(s.log, ["chord pwr_eng_toggle", "chord pwr_shd_toggle"]);
  });

  test("the second press after the window is two single presses", (t) => {
    const s = setup(t);
    s.input(btn("Wpn up"));
    s.tick(80);
    s.input(btn("Wpn down"));
    s.tick(80);
    assert.deepEqual(s.log, ["press Wpn up", "press Wpn down"]);
  });

  test("buttons from different chords don't combine", (t) => {
    const s = setup(t);
    s.input(btn("Wpn up"));
    s.input(btn("Eng down"));
    assert.deepEqual(s.log, ["press Wpn up"]);
    s.tick(80);
    assert.deepEqual(s.log, ["press Wpn up", "press Eng down"]);
  });

  test("a non-chord button during the wait fires the waiting press first", (t) => {
    const s = setup(t);
    s.input(btn("Wpn up"));
    s.input(btn("Gear"));
    assert.deepEqual(s.log, ["press Wpn up", "press Gear"]);
    s.tick(200);
    assert.equal(s.log.length, 2);
  });

  test("the same button twice is two presses, not a chord", (t) => {
    const s = setup(t);
    s.input(btn("Wpn up"));
    s.input(btn("Wpn up"));
    s.tick(80);
    assert.deepEqual(s.log, ["press Wpn up", "press Wpn up"]);
  });

  test("input is ignored while the boot screen plays", (t) => {
    const s = setup(t);
    s.block(true);
    s.input(btn("Gear"));
    s.input(btn("Wpn up"));
    s.tick(200);
    assert.deepEqual(s.log, []);
  });

  test("the chord window comes from the settings", (t) => {
    const s = setup(t, shipped.chords, 150);
    s.input(btn("Wpn up"));
    s.tick(120);
    s.input(btn("Wpn down"));
    assert.deepEqual(s.log, ["chord pwr_wpn_toggle"]);
  });
});

describe("clock", () => {
  const at = (h, m) => new Date(2026, 0, 1, h, m);
  test("12-hour, no AM/PM", () => {
    assert.equal(C.clockText(at(0, 5), false), "12:05");
    assert.equal(C.clockText(at(9, 30), false), "9:30");
    assert.equal(C.clockText(at(12, 0), false), "12:00");
    assert.equal(C.clockText(at(23, 59), false), "11:59");
  });
  test("24-hour, with leading zero", () => {
    assert.equal(C.clockText(at(0, 5), true), "00:05");
    assert.equal(C.clockText(at(9, 30), true), "09:30");
    assert.equal(C.clockText(at(23, 59), true), "23:59");
  });
});

describe("controller filter", () => {
  test("accepts only the AMPCD", () => {
    assert.ok(C.padMatches("MOZA FMP18 AMPCD (Vendor: 346e Product: 1302)", shipped.pad.device));
    assert.ok(!C.padMatches("Throttle - HOTAS Warthog (Vendor: 044f Product: 0404)", shipped.pad.device));
    assert.ok(!C.padMatches("R-VPC Stick WarBRD-D (Vendor: 3344 Product: 43f5)", shipped.pad.device));
  });
  test("an empty setting accepts every controller", () => assert.ok(C.padMatches("anything", "")));
});

describe("hit and missile alerts", () => {
  const inp = (o) => Object.assign({ hit: 0, misl: 0, shipHealth: null, actorHealth: null }, o);

  test("annunciator states become levels", () => {
    assert.equal(C.annLevel("nominal"), 0);
    assert.equal(C.annLevel("off"), 0);
    assert.equal(C.annLevel("minor_flashing"), 1);
    assert.equal(C.annLevel("minor_on"), 1);
    assert.equal(C.annLevel("major_on"), 2);
    assert.equal(C.annLevel(undefined), 0);
  });

  test("a hit fires once when the HIT lamp lights or gets worse, not while it stays lit", () => {
    assert.equal(C.alertChanges(inp({}), inp({ hit: 1 })).hit, 1);
    assert.equal(C.alertChanges(inp({ hit: 1 }), inp({ hit: 1 })).hit, 0);
    assert.equal(C.alertChanges(inp({ hit: 1 }), inp({ hit: 2 })).hit, 2);
    assert.equal(C.alertChanges(inp({ hit: 2 }), inp({ hit: 0 })).hit, 0);
  });

  test("a health drop is a hit; a rise or the first reading is not", () => {
    assert.equal(C.alertChanges(inp({ shipHealth: 0.9 }), inp({ shipHealth: 0.8 })).hit, 1);
    assert.equal(C.alertChanges(inp({ actorHealth: 80 }), inp({ actorHealth: 70 })).hit, 1);
    assert.equal(C.alertChanges(inp({ shipHealth: 0.8 }), inp({ shipHealth: 0.9 })).hit, 0);
    assert.equal(C.alertChanges(null, inp({ shipHealth: 0.5 })).hit, 0);
    assert.equal(C.alertChanges(inp({ shipHealth: null }), inp({ shipHealth: 0.5 })).hit, 0);
  });

  test("the missile warning follows the MISL lamp", () => {
    assert.equal(C.alertChanges(inp({}), inp({ misl: 2 })).missile, 2);
    assert.equal(C.alertChanges(inp({ misl: 2 }), inp({ misl: 0 })).missile, 0);
  });

  test("inputs are read from the state", () => {
    const S = { ship: { health: 0.5, ann: { hit: "major_flashing", misl: "minor_on" } }, actor: { vitals: { health: 90 } } };
    assert.deepEqual(C.alertInputs(S), { hit: 2, misl: 1, shipHealth: 0.5, actorHealth: 90 });
    assert.deepEqual(C.alertInputs({}), { hit: 0, misl: 0, shipHealth: null, actorHealth: null });
  });
});

describe("flight indicators", () => {
  test("enabled and active give on, armed, off or none", () => {
    assert.equal(C.indState({ enabled: true, active: true }), "on");
    assert.equal(C.indState({ enabled: true, active: false }), "armed");
    assert.equal(C.indState({ enabled: false, active: false }), "off");
    assert.equal(C.indState(null), "none");
    assert.equal(C.indState(undefined), "none");
  });
});

describe("ground vehicle buttons", () => {
  const b = C.defaultButtons();
  test("same positions as the ship set, so every physical button keeps its place", () => {
    for (const e of b.ORDER) assert.equal(b.GROUND[e].length, b.OSB[e].length, e);
    assert.deepEqual(C.buildPadMap(b.ORDER, b.GROUND, shipped.pad.buttons, shipped.pad.base).problems, []);
  });
  test("no gear, VTOL, dock, port lock or ATC; the power arrows are unchanged", () => {
    const labels = C.flattenButtons(b.ORDER, b.GROUND).map((o) => o.l);
    for (const l of ["Gear", "VTOL", "Dock", "Port lock", "ATC", "Xfrm"]) assert.ok(!labels.includes(l), l);
    for (const l of ["Engine", "Lights", "Doors", "Lock", "Brake", "Cruise", "Horn", "Menu"]) assert.ok(labels.includes(l), l);
    assert.deepEqual(b.GROUND.L.map((o) => o.cmd), b.OSB.L.map((o) => o.cmd));
    assert.deepEqual(b.GROUND.G.map((o) => o.cmd), b.OSB.G.map((o) => o.cmd));
    assert.deepEqual(C.validateChords(shipped.chords.filter((c) => /^(Wpn|Eng|Shld) /.test(c.k[0])), labels), []); // the power toggles
  });
});
