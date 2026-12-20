"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const GV = require("../renderer/ground.js");
const { adaptVehicle } = require("../src/adapter.js");
const { createShipFinder } = require("../src/outlines.js");

const ROOT = path.join(__dirname, "..", "..");

describe("ground vehicle page", () => {
  test("m/s become mph", () => {
    assert.equal(GV.mph(null), null);
    assert.equal(GV.mph(0), 0);
    assert.ok(Math.abs(GV.mph(10) - 22.369) < 0.001);
    assert.ok(Math.abs(GV.mph(44.704) - 100) < 0.001); // 100 mph
    assert.ok(Math.abs(GV.mph(-10) - 22.369) < 0.001);  // reversing still shows the size of the speed
  });

  test("compass points and heading text", () => {
    assert.equal(GV.cardinal(0), "N");
    assert.equal(GV.cardinal(44), "NE");
    assert.equal(GV.cardinal(90), "E");
    assert.equal(GV.cardinal(350), "N");
    assert.equal(GV.cardinal(-90), "W");
    assert.equal(GV.hdgText(7), "007");
    assert.equal(GV.hdgText(359.6), "000");
    assert.equal(GV.hdgText(270), "270");
  });

  test("speedometer tick steps stay readable", () => {
    assert.equal(GV.tickStep(60), 10);
    assert.equal(GV.tickStep(120), 20);
    assert.equal(GV.tickStep(200), 50);
  });

  test("speedometer shows mph, the m/s value, and pegs the needle above the scale", () => {
    const sp = GV.speedo(20, 120);
    assert.match(sp, /aria-label="Speed 45 mph"/);
    assert.match(sp, />45<\/text>/);
    assert.match(sp, />20 m\/s</);
    assert.match(sp, />120<\/text>/);                     // top label
    assert.match(sp, /--to:-30.52deg/);                     // 44.7 of 120 mph on a 240 degree scale
    assert.match(sp, /sp-band sp-g/);
    assert.match(sp, /sp-band sp-r/);
    assert.match(GV.speedo(100, 120), /--to:120deg/);        // 224 mph: needle pegged
    assert.match(GV.speedo(100, 120), />224<\/text>/);
    const none = GV.speedo(null, 120);
    assert.match(none, />--<\/text>/);
    assert.doesNotMatch(none, /sp-val/);
  });

  test("needle sweeps from the last speed shown", () => {
    assert.match(GV.speedo(20, 120, 0), /--from:-120deg;--to:-30.52deg/);
    assert.match(GV.speedo(20, 120, null), /--from:-30.52deg;--to:-30.52deg/); // first draw: no sweep
  });

  test("heading strip centres the heading and labels the points", () => {
    const t = GV.headingTape(90);
    assert.match(t, />090\u00b0</);
    assert.match(t, /hdg-l pt" x="200" y="21">E</);        // east in the middle
    assert.match(t, /hdg-l pt" x="50" y="21">NE</);         // 45 degrees to the left
    assert.match(GV.headingTape(350), /hdg-l pt n" x="233.33" y="21">N</);
    const none = GV.headingTape(null);
    assert.match(none, /hdg-tape none/);
    assert.match(none, />---</);
  });

  test("hull fill drops from the roof to the ground", () => {
    const box = { x: 15, y: 100, w: 370, h: 200 };
    assert.equal(GV.fillTop(box, 100), 100);
    assert.equal(GV.fillTop(box, 50), 200);
    assert.equal(GV.fillTop(box, 0), 300);
    const shape = { d: "M15 100H385V300H15Z", box };
    const s = GV.side({ shape, hull: 30, id: "x" });
    assert.match(s, /viewBox="11 96 378 208"/); // cropped to the vehicle
    assert.match(s, /g-hull g-warn/);
    assert.doesNotMatch(GV.side({ shape, hull: null }), /g-hull g-/);
    assert.match(GV.side({ shape: null, hull: 80 }), /g-fallback/);
  });

  test("page shows hull, dials and fuel, and says when the outline is missing", () => {
    const p = GV.page({ hull: 87, speed: 10, heading: 45, fuel: 60 }, { shape: { d: "M0 0Z", box: { x: 0, y: 0, w: 10, h: 10 } } }, 120);
    assert.equal(p.g, "auto 1fr");
    assert.match(p.html, /Fuel<\/span><span class="bar "><i style="width:60%/);
    assert.match(p.html, /87<span class="unit">%/);
    assert.match(p.html, /Speed 22 mph/);
    assert.match(p.html, /Heading 045 degrees/);
    const q = GV.page({ hull: null, speed: 0, heading: null }, null, 120);
    assert.equal(q.g, "auto 1fr");
    assert.doesNotMatch(q.html, /Fuel/);
    assert.match(q.html, /No hull data/);
    assert.match(q.html, /No outline for this vehicle/);
  });
});

describe("adapter: speed and heading", () => {
  test("instruments map to S.ship", () => {
    const r = adaptVehicle({ state: { type: "VEHICLE_TYPE_GROUND", flight: { instruments: { speed: -12.5, heading: -90 } } } });
    assert.equal(r.type, "ground");
    assert.equal(r.speed, 12.5);
    assert.equal(r.heading, 270);
    assert.equal(adaptVehicle({ state: { flight: { instruments: { speed: 1, heading: 725 } } } }).heading, 5);
    assert.equal(adaptVehicle({ state: { name: "X" } }).speed, undefined);
  });
});

describe("ground vehicle list", () => {
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "ground-vehicles.json"), "utf8")).ships;
  const files = fs.readdirSync(path.join(ROOT, "Outlines", "Ground")).filter((f) => f.toLowerCase().endsWith(".svg")).map((f) => f.slice(0, -4).toLowerCase());

  test("every entry uses an outline that exists, and every outline is used", () => {
    // outline "" = no outline drawn yet (the MFC); the page shows the plain stand-in.
    for (const s of list) if (s.outline) assert.ok(files.includes(s.outline.toLowerCase()), `${s.variant}: no Outlines/Ground/${s.outline}.svg`);
    for (const f of files) assert.ok(list.some((s) => s.outline.toLowerCase() === f), `${f}.svg is not in ground-vehicles.json`);
  });

  test("game-style names find the right outline", () => {
    const find = createShipFinder(list);
    assert.equal(find("TMBL_Cyclone_AA").outline, "Cyclone AA");
    assert.equal(find("GRIN_ROC_DS").outline, "ROC-DS");
    assert.equal(find("Greycat ROC").outline, "ROC");
    assert.equal(find("RSI Ursa Medivac").outline, "Ursa");
    assert.equal(find("Anvil Ballista Snowblind").outline, "Ballista");
  });
});

// Live values seen 2026-12-18 (Kruger L-21 Wolf): health, shields and fuel are 0 to 1.
const { test: t2 } = require("node:test");
const assert2 = require("node:assert/strict");
t2("adapter maps live ship hull, fuel and shields (0 to 1) to percent", () => {
  const r = adaptVehicle({ state: { health: 0.5, shields: { level: 0.25, faces: [0.25] },
    flight: { instruments: { hydrogen_fuel: 1, quantum_fuel: 0.8 } } } });
  assert2.equal(r.hull, 50); assert2.equal(r.health, 0.5);
  assert2.deepEqual(r.shields, { front: 25, right: 25, back: 25, left: 25 });
  assert2.deepEqual(r.shieldFaces, [25]);
  assert2.equal(r.fuel, 100); assert2.ok(Math.abs(r.qfuel - 80) < 1e-9);
  assert2.equal(adaptVehicle({ state: { name: "X" } }).hull, undefined);
});

// Live 2026-12-18: ground vehicles send vehicle: null; the seat name says which vehicle it is.
describe("ground vehicle from the seat name", () => {
  const A = require("../src/adapter.js");
  const seated = (seat) => ({ vehicle: null, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_SEATED", seat_name: seat } } });

  test("reads the vehicle code from real seat names", () => {
    assert.equal(A.seatVehicle("GRIN_MXC_SCItem_SeatDashboard_Pilot_902051080808"), "GRIN_MXC");
    assert.equal(A.seatVehicle("ANVL_Spartan_SCItem_Seat_Driver_902049962024"), "ANVL_Spartan");
    assert.equal(A.seatVehicle("ANVL_Ballista_Seat_Driver_123"), "ANVL_Ballista");
    assert.equal(A.seatVehicle(""), "");
    assert.equal(A.seatVehicle(undefined), "");
  });

  test("seated with no vehicle frame: a ground vehicle with every reading cleared", () => {
    const s = A.adapt(seated("GRIN_MXC_SCItem_SeatDashboard_Pilot_902051080808")).ship;
    assert.equal(s.seat, "GRIN_MXC"); assert.equal(s.className, "GRIN_MXC"); assert.equal(s.name, "MXC");
    assert.equal(s.type, "ground");
    for (const k of ["speed", "heading", "hull", "health", "fuel", "qfuel", "shields"]) assert.equal(s[k], null, k);
    assert.equal(s.ann.hit, ""); assert.equal(s.ifcs.coupled, null);
  });

  test("no seat-name vehicle on foot, with no seat name, or when the vehicle frame is there", () => {
    assert.equal(A.adapt({ vehicle: null, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_ON_FOOT", seat_name: "" } } }).ship, undefined);
    assert.equal(A.adapt(seated("")).ship, undefined);
    const r = A.adapt({ vehicle: { state: { name: "Kruger L-21 Wolf" } }, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_SEATED", seat_name: "Krig_l21_Seat_1" } } });
    assert.equal(r.ship.name, "Kruger L-21 Wolf"); assert.equal(r.ship.seat, undefined);
  });

  test("seat codes find the right vehicle in the ground list (with the MXC -> MFC override)", () => {
    const list = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "ground-vehicles.json"), "utf8")).ships;
    const over = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8")).outlines.overrides;
    const find = createShipFinder(list, over);
    assert.equal(find("ANVL_Spartan").variant, "Spartan");
    const mfc = find("GRIN_MXC");
    assert.equal(mfc.variant, "MFC"); assert.equal(mfc.manufacturer, "Greycat Industrial");
  });
});

describe("seat-name vehicles wait for the ship's own data", () => {
  const A = require("../src/adapter.js");
  const { createSeatVehicles } = require("../src/seat.js");
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "ground-vehicles.json"), "utf8")).ships;
  const over = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8")).outlines.overrides;
  const findGround = createShipFinder(list, over);
  const seated = (seat, vehicle = null) => ({ vehicle, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_SEATED", seat_name: seat } } });
  const make = () => { let t = 0; const step = createSeatVehicles({ findGround, delayMs: 4000, now: () => t }); return { step, at: (ms) => { t = ms; } }; };

  test("a ground vehicle shows only after 4 s; before that the screen gets a blank vehicle", () => {
    const { step, at } = make();
    at(0); let s = step(A.adapt(seated("ANVL_Spartan_SCItem_Seat_Driver_1"))).ship;
    assert.equal(s.name, ""); assert.equal(s.type, ""); assert.equal(s.hull, null);
    at(3999); assert.equal(step(A.adapt(seated("ANVL_Spartan_SCItem_Seat_Driver_1"))).ship.type, "");
    at(4000); s = step(A.adapt(seated("ANVL_Spartan_SCItem_Seat_Driver_1"))).ship;
    assert.equal(s.name, "Spartan"); assert.equal(s.type, "ground"); assert.equal(s.manufacturer, "Anvil Aerospace");
    at(5000); assert.equal(step(A.adapt(seated("GRIN_MXC_SCItem_SeatDashboard_Pilot_2"))).ship.name, "", "a new seat starts the wait again");
  });

  test("a ship's seat (the Zeus, 7+ s before its data) never becomes a vehicle", () => {
    const { step, at } = make();
    for (const ms of [0, 4000, 11000]) { at(ms); const s = step(A.adapt(seated("RSI_Zeus_Seat_Pilot_1"))).ship; assert.equal(s.type, ""); assert.equal(s.name, ""); }
    at(11500); const r = step(A.adapt(seated("RSI_Zeus_Seat_Pilot_1", { state: { name: "RSI Zeus Mk II CL", type: "VEHICLE_TYPE_SPACESHIP" } })));
    assert.equal(r.ship.name, "RSI Zeus Mk II CL"); assert.equal(r.ship.type, "spaceship");
  });

  test("leaving the seat, or the ship's data arriving, restarts the wait", () => {
    const { step, at } = make();
    at(0); step(A.adapt(seated("ANVL_Spartan_1")));
    at(3000); step(A.adapt({ vehicle: null, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_ON_FOOT", seat_name: "" } } }));
    at(5000); assert.equal(step(A.adapt(seated("ANVL_Spartan_1"))).ship.type, "");
    at(9000); assert.equal(step(A.adapt(seated("ANVL_Spartan_1"))).ship.type, "ground");
  });
});

describe("altitude (Ship page gauge)", () => {
  const { adaptVehicle: av } = require("../src/adapter.js");
  const G = require("../renderer/gauge.js");
  test("altitude only while the game sends it", () => {
    const r = av({ state: { flight: { instruments: { altitude: 1200, radar_altitude: 300, vertical_speed_indicator: -4 } } } });
    assert.equal(r.altitude, 1200); assert.equal(r.radarAlt, 300); assert.equal(r.vsi, -4);
    assert.equal(av({ state: { flight: { instruments: { radar_altitude: 0 } } } }).altitude, null);
  });
  test("fill colour zones: 15,000 / 10,000 / 5,000 ft", () => {
    assert.equal(G.altZone(16000 / G.FT), "hi"); assert.equal(G.altZone(14000 / G.FT), "z1");
    assert.equal(G.altZone(9000 / G.FT), "z2"); assert.equal(G.altZone(4000 / G.FT), "z3"); assert.equal(G.altZone(null), "hi");
    assert.match(G.altTape(20000, 1000, 0), /alt-fill alt-z3/); // colour follows height above the ground
  });
  test("gauge scale and readout", () => {
    assert.equal(G.altFrac(0.1), 0); assert.ok(Math.abs(G.altFrac(304.8) - 0.5) < 0.001); assert.equal(G.altFrac(1e7), 1); assert.equal(G.altFrac(-50), 0);
    assert.match(G.altText(100), /^328<tspan[^>]*> ft/); assert.match(G.altText(10000), /^32,808/); assert.match(G.altText(100000), /^328k/);
    const h = G.altTape(350, 120, -4);
    assert.match(h, /AGL 394/); assert.match(h, /alt-dn/); assert.match(h, /13<tspan class="alt-u"> ft\/s/); assert.ok(!/NaN|undefined/.test(G.altTape(null, null, null)));
  });
});
