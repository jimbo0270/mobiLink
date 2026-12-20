"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const C = require("../renderer/core.js");
const P = require("../renderer/person.js");
const A = require("../src/adapter.js");
const { loadConfig } = require("../src/config.js");

const shipped = loadConfig(path.join(__dirname, "..", "config.json"));

describe("display mode", () => {
  test("picks the page set from locomotion", () => {
    assert.equal(C.modeFor({ locomotion: "foot" }), "foot");
    assert.equal(C.modeFor({ locomotion: "eva" }), "eva");
    assert.equal(C.modeFor({ locomotion: "seated" }), "ship");
    assert.equal(C.modeFor({ locomotion: "" }), "ship");
    assert.equal(C.modeFor(undefined), "ship");
  });
});

describe("On-foot buttons", () => {
  const B = C.defaultButtons();
  const foot = C.fitButtons(shipped.footButtons, B.OSB, B.ORDER);

  test("keep every physical button in its place", () => {
    for (const e of B.ORDER) assert.equal(foot[e].length, B.OSB[e].length, e);
    assert.equal(C.flattenButtons(B.ORDER, foot).length, C.flattenButtons(B.ORDER, B.OSB).length);
  });

  test("hold all 20 emotes, each with its own command, and a blank GAIN button", () => {
    const all = C.flattenButtons(B.ORDER, foot).filter((o) => !o.blank);
    assert.equal(all.length, 20);
    assert.equal(new Set(all.map((o) => o.cmd)).size, 20);
    assert.ok(foot.G[0].blank);
  });

  test("pad missing positions with blanks and drop extras", () => {
    const f = C.fitButtons({ T: [{ l: "A", cmd: "a" }], R: new Array(9).fill({ l: "X", cmd: "x" }) }, B.OSB, B.ORDER);
    assert.equal(f.T[0].l, "A");
    assert.ok(f.T[1].blank);
    assert.equal(f.R.length, 5);
  });

  test("the On-foot buttons resolve through the same gamepad map", () => {
    const pm = C.buildPadMap(B.ORDER, foot, shipped.pad.buttons, shipped.pad.base);
    assert.deepEqual(pm.problems, []);
  });
});

describe("personal pages", () => {
  const actor = { vitals: { health: 87, oxygen: 20, nutrition: 76, hydration: 42, heartRate: 82, gravity: 0.8, pressure: 0.92 }, env: { temp: -24, breathable: false } };

  test("On foot shows the values, their colours and the air warning", () => {
    const h = P.footPage(actor, { link: "Live", version: "1.2.3", beat: { period: 731, phase: 0 } });
    assert.match(h, /Health<\/span><\/div><b class="ml-v ml-">87/);
    assert.match(h, /Oxygen<\/span><\/div><b class="ml-v ml-bad">20/);
    assert.match(h, /Hydration<\/span><\/div><b class="ml-v ml-warn">42/);
    assert.match(h, /Env\. temp<\/span><\/div><b class="ml-v ml-warn">\u221211<span class="pu">\u00b0F/); // -24 C = -11.2 F, Cold (amber)
    assert.match(h, /ml-card alert.*Not breathable/);
    assert.match(h, /Personal telemetry — Live/);
    assert.match(h, /mobiLink OS v1\.2\.3/);
    assert.match(h, /microtech\.svg/);
    assert.match(h, /<div class="ml" style="--beat:731ms;--del:0ms">/);
  });

  test("missing values show --, no warning, and a still figure", () => {
    const h = P.footPage({});
    assert.ok(!/NaN|undefined/.test(h));
    assert.doesNotMatch(h, /alert/);
    assert.match(h, /No data/);
    assert.match(h, /class="an still"/);
    assert.match(h, /<path d="M0 20H120"\/>/); // flat ECG line
  });

  test("anatomy figure follows health, oxygen, heart rate and body temperature", () => {
    const beat = { period: 750, phase: 0.5 };
    const f = P.anatomy({ vitals: { health: 40, oxygen: 50, heartRate: 80, bodyTemp: 38 } }, beat, 7500);
    assert.match(f, /src="img\/anatomy\.png"/);
    assert.match(f, /z-warn" data-part="torso"/);          // health 40: body recoloured amber
    assert.match(f, /an-empty" x="110" y="172" width="160" height="70.5"/); // lungs dimmed above half full
    assert.match(f, /an-lvl o2-ok" x1="110" y1="242.5"/);
    assert.doesNotMatch(f, /class="an-o2 /);               // oxygen fine: lungs keep their own colour
    assert.match(f, /an-heat/);                            // 38 C: warm tint
    assert.equal((f.match(/class="an-pulse"/g) || []).length, 6); // six main arteries
    assert.match(f, /an-scan[^>]*animation-delay:-2500ms/); // scan line carries on (7500 ms into a 5 s sweep)
    assert.doesNotMatch(P.anatomy({ vitals: { bodyTemp: 37 } }), /an-heat/);
    const low = P.anatomy({ vitals: { oxygen: 10 } });
    assert.match(low, /an-flow o2-bad/);
    assert.match(low, /class="an-o2 o2-bad"/);
    assert.match(P.anatomy({}), /class="an still"/);
    assert.doesNotMatch(P.anatomy({}), /an-empty/);
  });

  test("body zones use limb data when there is some, otherwise health", () => {
    const f = P.anatomy({ vitals: { health: 90 }, limbs: { leftArm: 20, rightLeg: 45 } });
    assert.match(f, /z-bad" data-part="leftArm"/);
    assert.match(f, /z-warn" data-part="rightLeg"/);
    assert.match(f, /z-ok" data-part="head"/);
    assert.match(P.anatomy({ vitals: { health: 30 } }), /z-warn" data-part="torso"/);
    assert.match(P.anatomy({}), /z-none" data-part="head"/);
    for (const p of P.PARTS) assert.ok(P.ZONES[p[0]], p[0] + " has a zone");
  });

  test("body temperature states", () => {
    assert.equal(P.bodyTemp(37).text, "Normal");
    assert.equal(P.bodyTemp(38).level, "warn");
    assert.equal(P.bodyTemp(39.5).text, "High");
    assert.equal(P.bodyTemp(35.5).tint, "cold");
    assert.equal(P.bodyTemp(34).text, "Hypothermic");
    assert.equal(P.bodyTemp(null).level, "none");
  });

  test("heartbeat phase carries on across redraws and heart rate changes", () => {
    const b = P.createBeat();
    assert.deepEqual(b.at(60, 0), { period: 1000, phase: 0 });
    assert.equal(b.at(60, 250).phase, 0.25);
    assert.equal(b.at(120, 1250).phase, 0.25);  // one full beat later: same point of the beat, now 500 ms long
    assert.equal(b.at(120, 1500).phase, 0.75);
    assert.equal(b.at(null, 1600).period, null);
  });

  test("EVA: full-screen mobiLink page with blood oxygen (no time left) and the suit figure", () => {
    const h = P.evaPage(actor, { o2Left: 12.5, link: "Live", version: "1.2.3" });
    assert.match(h, /EVA status/);
    assert.match(h, /Blood O2/);
    assert.doesNotMatch(h, /Suit oxygen|left</); // vitals.oxygen is blood saturation, not suit supply
    assert.match(h, /Suit telemetry — Live/);
    assert.match(h, /mobiLink OS v1\.2\.3/);
    assert.match(h, /an sv/);
    assert.match(P.evaPage(actor, {}), /Critical/); // the oxygen status word
    assert.ok(!/NaN|undefined/.test(P.evaPage({}, null)));
    assert.ok(!/NaN|undefined/.test(P.evaPage({})));
  });

  test("EVA: health and heart rate panels, vertical gauges and exposure rows", () => {
    const h = P.evaPage({ vitals: { health: 20, heartRate: 90, oxygen: 98, bodyTemp: 37, hydration: 40, nutrition: 80, gravity: 0, pressure: 0 },
      env: { temp: -120, radiation: 0, breathable: false } }, { beat: { period: 667, phase: 0 } });
    assert.match(h, /mx-hero mx-bad/);                       // health 20%: red, blinking panel
    assert.match(h, /Critical/);                             // health status word
    assert.match(h, /mx-heart ml-ok beat/);                  // heart pulses with the beat
    assert.equal((h.match(/class="vg vg-/g) || []).length, 7); // four vitals, three environment gauges: no radiation, so no Rad. gauge (2026-12-20)
    assert.doesNotMatch(h, /Radiation/);
    const hr = P.evaPage({ vitals: {}, env: { radiation: 0.5 } }, {});     // radiation present: gauge and exposure row come back
    assert.equal((hr.match(/class="vg vg-/g) || []).length, 8); assert.match(hr, /Radiation/); assert.match(hr, /Elevated/);
    assert.match(h, /vg vg-warn"><b class="vg-v">40/);       // hydration 40%: amber
    assert.match(h, /class="vg-f" style="height:32.5%"/);    // env. temp -120 C on the -250..150 C scale
    assert.match(h, /mx-sealed/);                            // unbreathable air on EVA is calm, not a red alarm
    assert.match(h, /Suit sealed/);
    assert.doesNotMatch(h, /mx-atm mx-bad/);
    assert.match(h, /Zero-G/);
    assert.match(h, /Vacuum/);
    assert.match(h, /class="mx-ecg"/);                        // heart rate strip across the bottom
    assert.match(h, /class="mx-run" style="--bw:80.04px"/);  // 667 ms beat at 0.12 px/ms
    const none = P.evaPage({});
    assert.doesNotMatch(none, /mx-run/);                     // no heart rate: flat line, no scrolling
    assert.match(none, /vg vg-none/);
    assert.match(none, /class="vg-f" style="height:0%"/);
  });

  test("suit: outside temperature, radiation and body temperature show on the suit", () => {
    assert.deepEqual(P.suitEffects({}), { env: "", envLevel: "", rad: "", body: "", bodyAmt: 0 });
    const cold = P.suit({ env: { temp: -120 } });
    assert.match(cold, /class="sv-cold sv-bad"/);
    assert.match(cold, /sv-vfrost/);                          // extreme cold frosts the visor
    const chilly = P.suit({ env: { temp: -20 } });
    assert.match(chilly, /class="sv-cold sv-warn"/);
    assert.doesNotMatch(chilly, /sv-vfrost/);
    assert.match(P.suit({ env: { temp: 70 } }), /class="sv-hot sv-bad"/);
    assert.doesNotMatch(P.suit({ env: { temp: 20 } }), /class="sv-(cold|hot)/);
    const rad = (r) => (P.suit({ env: { radiation: r } }).match(/class="sv-speck"/g) || []).length;
    assert.equal(rad(0), 0);
    assert.equal(rad(0.5), 12);                               // elevated: some specks
    assert.equal(rad(2), P.SPECKS.length);                    // severe: all of them
    assert.match(P.suit({ env: { radiation: 2 } }), /sv-radrim/);
    assert.match(P.suit({ vitals: { bodyTemp: 39.5 } }), /sv-btemp sv-hot/);
    assert.match(P.suit({ vitals: { bodyTemp: 34 } }), /sv-btemp sv-cold/);
    assert.ok(!/NaN|undefined/.test(P.suit({ env: { temp: -120, radiation: 2 }, vitals: { bodyTemp: 39 } }, null, 12345)));
  });

  test("On foot: the figure gets the same cold, heat and radiation effects", () => {
    assert.doesNotMatch(P.anatomy({ env: { temp: 20, radiation: 0 } }), /an-haz/); // nothing to show: no extra layer
    assert.match(P.anatomy({ env: { temp: -120 } }), /class="sv-cold sv-bad"/);
    assert.match(P.anatomy({ env: { temp: 70 } }), /class="sv-hot sv-bad"/);
    const rad = P.anatomy({ env: { radiation: 0.5 } });
    assert.match(rad, /sv-radrim/);
    assert.equal((rad.match(/class="sv-speck"/g) || []).length, 12);
    assert.doesNotMatch(P.anatomy({ env: { temp: -120 } }), /sv-vfrost/); // no visor on foot
  });

  test("suit: the chest unit is drawn 40% larger", () => {
    assert.match(P.suit({}), /class="sv-chest" transform="translate\(190 243\) scale\(1\.4\)/);
  });

  test("suit: oxygen colours the helmet and chest unit, health tints the suit", () => {
    const low = P.suit({ vitals: { oxygen: 20, health: 30 } });
    assert.match(low, /sv-rim o2-bad/);
    assert.match(low, /sv-o2 o2-bad" x="168" y="236" width="8.8"/);
    assert.match(low, /sv-z z-warn" data-part="torso"/);
    const good = P.suit({ vitals: { oxygen: 90, health: 90 }, limbs: { leftArm: 10 } });
    assert.match(good, /sv-rim o2-ok/);
    assert.match(good, /sv-z z-bad" data-part="leftArm"/);
    assert.match(good, /sv-z z-ok" data-part="head"/);
    assert.doesNotMatch(P.suit({}), /class="sv-o2 /); // no oxygen data: empty bar
  });

  test("On foot keeps its page after the shared-frame change", () => {
    const h = P.footPage(actor, { link: "Demo", version: "9" });
    assert.match(h, /Personal status/); assert.match(h, /Personal telemetry — Demo/); assert.match(h, /an-img/);
  });

  test("limbs colour each body part and name the weakest", () => {
    const limbs = { head: 100, torso: 90, rightArm: 80, leftArm: 30, rightLeg: 100, leftLeg: 100 };
    const fig = P.figure("eva", limbs);
    assert.match(fig, /pf-warn" data-part="leftArm"/);
    assert.match(fig, /pf-ok" data-part="head"/);
    assert.deepEqual(P.limbSummary(limbs), { has: true, text: "Left arm 30%", level: "warn" });
    assert.equal(P.limbSummary(null).text, "No data");
    assert.equal(P.limbSummary({ head: 90 }).text, "All nominal");
  });

  test("environmental temperature converts Celsius to Fahrenheit", () => {
    assert.equal(P.cToF(0), 32);
    assert.equal(P.cToF(100), 212);
    assert.equal(P.cToF(-40), -40);
    assert.match(P.evaPage({ env: { temp: -120 } }), /\u2212184<span class="pu">\u00b0F/);
  });

  test("oxygen trend estimates the time left only while it falls", () => {
    const t = P.createTrend(60000, 10000);
    t.add(0, 80);
    assert.equal(t.minutesLeft(), null);
    t.add(30000, 79); // 2% per minute, 79% left
    assert.equal(Math.round(t.minutesLeft()), 40);
    t.add(40000, 100); // refilled
    assert.equal(t.minutesLeft(), null);
  });
});

describe("telemetry adapter (actor)", () => {
  test("maps locomotion names and numbers", () => {
    assert.equal(A.adapt({ actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_EVA" } } }).actor.locomotion, "eva");
    assert.equal(A.adapt({ actor: { state: { locomotion: 1 } } }).actor.locomotion, "foot");
    assert.equal(A.adapt({ actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_SEATED" } } }).actor.locomotion, "seated");
  });

  test("turns gauges into percent and keeps the environment", () => {
    const out = A.adapt({ actor: {
      vitals: { health: { current: 50, max: 200 }, oxygen: { current: 0.6, max: 1 }, thirst: { current: 3, max: 0 }, heart_rate: 80, gravity: 0, pressure: 1 },
      environment: { external_temperature: -100, ambient_radiation_rate: 0.1, breathable_atmosphere: false }
    } });
    assert.equal(out.actor.vitals.health, 25);
    assert.ok(Math.abs(out.actor.vitals.oxygen - 60) < 1e-9);
    assert.equal(out.actor.vitals.hydration, null);
    assert.equal(out.actor.vitals.gravity, 0);
    assert.deepEqual(out.actor.env, { temp: -100, radiation: 0.1, breathable: false });
  });

  test("maps annunciators and raw ship health", () => {
    const out = A.adapt({ vehicle: { state: { health: 0.6, annunciators: { hit: "ANNUNCIATOR_STATE_MAJOR_FLASHING", misl: 4, pwr: "ANNUNCIATOR_STATE_NOMINAL" } } } });
    assert.equal(out.ship.health, 0.6);
    assert.equal(out.ship.ann.hit, "major_flashing");
    assert.equal(out.ship.ann.misl, "minor_on");
    assert.equal(out.ship.ann.pwr, "nominal");
  });

  test("maps the IFCS flags and master mode", () => {
    const out = A.adapt({ vehicle: { state: {
      flight: { settings: { ifcs_coupled: { enabled: true, active: true }, ifcs_g_safe: { enabled: true, active: false }, ifcs_stability: null } },
      master_mode: { mode: "VEHICLE_MASTER_MODE_STEALTH", spooled: false } } } });
    assert.deepEqual(out.ship.ifcs.coupled, { enabled: true, active: true });
    assert.deepEqual(out.ship.ifcs.gsafe, { enabled: true, active: false });
    assert.equal(out.ship.ifcs.stability, null);
    assert.deepEqual(out.ship.master, { mode: "stealth", spooled: false });
  });

  test("maps the vehicle type and leaves out missing frames", () => {
    assert.deepEqual(A.adapt({ vehicle: { state: { name: "X", type: "VEHICLE_TYPE_GRAVLEV" } } }), { ship: { name: "X", type: "gravlev" }, wpn: null, inTurret: false });
    assert.deepEqual(A.adapt({ header: { sequence: 1 } }), {});
  });
});

describe("settings", () => {
  test("start-up screen 5 s, ship boot screens 1.5 s, Drake 2.1 s", () => {
    assert.equal(shipped.startupMs, 5000);
    assert.equal(shipped.bootMs, 1500);
    assert.equal(C.themeFor(shipped.themes, "Drake Interplanetary").bootMs, 2100);
    assert.equal(C.themeFor(shipped.themes, "Anvil Aerospace").bootMs, undefined);
  });
});

describe("environment hazards (On foot / EVA)", () => {
  test("temperature, atmosphere and radiation levels", () => {
    const hz = (env) => P.hazards({ env });
    assert.equal(hz({ temp: 21 }).temp.level, "ok");
    assert.equal(hz({ temp: -24 }).temp.level, "warn");
    assert.equal(hz({ temp: -120 }).temp.level, "bad");
    assert.equal(hz({ temp: 45 }).temp.text, "Hot");
    assert.equal(hz({ temp: 80 }).temp.level, "bad");
    assert.equal(hz({}).temp.level, "none");
    assert.equal(hz({ breathable: false }).air.tip, "Helmet required");
    assert.equal(hz({ breathable: true }).air.level, "ok");
    assert.equal(hz({ radiation: 0 }).rad.text, "Clear");
    assert.equal(hz({ radiation: 0.3 }).rad.level, "warn");
    assert.equal(hz({ radiation: 5 }).rad.level, "bad");
  });
  test("radiation alert level", () => {
    assert.equal(P.radAlert(null), 0);
    assert.equal(P.radAlert({ radiation: 0 }), 0);
    assert.equal(P.radAlert({ radiation: 0.3 }), 1);
    assert.equal(P.radAlert({ radiation: 5 }), 2);
  });
  test("On-foot page: hazard panel under the figure, no Injuries card", () => {
    const h = P.footPage({ vitals: {}, env: { temp: -60, radiation: 0.3, breathable: false } }, {});
    assert.match(h, /class="ml-hz"/);
    assert.doesNotMatch(h, /Injuries/);
    assert.match(h, /Extreme cold/);
    assert.match(h, /hz-warn/);
    assert.match(h, /Helmet required/);
  });
});

describe("On foot: radiation and intoxication only when present (2026-12-20)", () => {
  test("radiation card and hazard row hidden while clear", () => {
    const clear = P.footPage({ vitals: {}, env: { radiation: 0 } }, {}), hot = P.footPage({ vitals: {}, env: { radiation: 2 } }, {});
    assert.doesNotMatch(clear, /Radiation/); assert.match(hot, /Radiation/); assert.match(hot, /Severe/);
    assert.doesNotMatch(P.footPage({ vitals: {}, env: {} }, {}), /Radiation/); // no data: hidden too
  });
  test("intoxication card only while above 0", () => {
    assert.equal(P.intoxState(0), null); assert.equal(P.intoxState(null), null);
    assert.equal(P.intoxState(1).text, "Mild"); assert.equal(P.intoxState(2).text, "Intoxicated"); assert.equal(P.intoxState(3).level, "bad");
    assert.doesNotMatch(P.footPage({ vitals: { intox: 0 }, env: {} }, {}), /Intoxication/);
    const od = P.footPage({ vitals: { intox: 3 }, env: {} }, {});
    assert.match(od, /Intoxication/); assert.match(od, /Overdose/); assert.match(od, /ml-card alert/);
  });
  test("adapter: intoxication_level -> vitals.intox", () => {
    assert.equal(A.adapt({ actor: { vitals: { intoxication_level: 2 } } }).actor.vitals.intox, 2);
  });
});
