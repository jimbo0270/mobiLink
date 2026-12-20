"use strict";
const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { readSheet } = require("../tools/xlsx.js");
const { buildMap } = require("../tools/build-outline-map.js");
const { normalize, createShipFinder, readOutline } = require("../src/outlines.js");
const G = require("../renderer/gauge.js");

let dir;
before(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "mfd-ships-")); });
after(() => { fs.rmSync(dir, { recursive: true, force: true }); });

// Writes a zip; entries are deflated except those named in `stored`.
function zip(file, entries, stored = []) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const raw = Buffer.from(text, "utf8"), deflate = !stored.includes(name);
    const data = deflate ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(deflate ? 8 : 0, 8);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(deflate ? 8 : 0, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, n, data); centrals.push(ch, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  fs.writeFileSync(file, Buffer.concat([...locals, cd, end]));
}

function workbook(file, sheetXml) {
  zip(file, {
    "xl/workbook.xml": '<workbook><sheets><sheet name="Notes" sheetId="1" r:id="rId1"/><sheet name="Ship Lookup" sheetId="2" r:id="rId2"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
    "xl/sharedStrings.xml": '<sst><si><t>Primary Ship</t></si><si><t>Ship Variant</t></si><si><t>Manufacturer</t></si><si><r><t>Hy</t></r><r><t>ūn</t></r></si><si><t>Grey&apos;s Market</t></si></sst>',
    "xl/worksheets/sheet1.xml": "<worksheet><sheetData/></worksheet>",
    "xl/worksheets/sheet2.xml": sheetXml
  }, ["xl/worksheets/sheet1.xml"]);
}

describe("xlsx reader", () => {
  test("reads shared, rich, inline and numeric cells, keeping column positions", () => {
    const f = path.join(dir, "a.xlsx");
    workbook(f, `<worksheet><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
      <row r="2"><c r="A2" t="inlineStr"><is><t>Hyun</t></is></c><c r="B2" t="s"><v>3</v></c><c r="C2" t="s"><v>4</v></c></row>
      <row r="3"><c r="A3" t="str"><f>A2</f><v>Hull &amp; C</v></c><c r="C3"><v>100</v></c></row>
    </sheetData></worksheet>`);
    assert.deepEqual(readSheet(f, "Ship Lookup"), [
      ["Primary Ship", "Ship Variant", "Manufacturer"],
      ["Hyun", "Hyūn", "Grey's Market"],
      ["Hull & C", "", "100"]
    ]);
  });

  test("a missing sheet names the sheets that exist", () => {
    const f = path.join(dir, "b.xlsx");
    workbook(f, "<worksheet><sheetData/></worksheet>");
    assert.throws(() => readSheet(f, "Ships"), /Sheets: Notes, Ship Lookup/);
  });

  test("a file that isn't a spreadsheet is reported", () => {
    const f = path.join(dir, "c.xlsx");
    fs.writeFileSync(f, "hello");
    assert.throws(() => readSheet(f, "Ship Lookup"), /Not an .xlsx/);
  });

  test("reads the real spreadsheet", { skip: !fs.existsSync(path.join(__dirname, "..", "..", "Ship Variants and Manufacturers.xlsx")) }, () => {
    const rows = readSheet(path.join(__dirname, "..", "..", "Ship Variants and Manufacturers.xlsx"), "Ship Lookup");
    assert.deepEqual(rows[0].slice(0, 3), ["Primary Ship", "Ship Variant", "Manufacturer"]);
  });
});

describe("buildMap (spreadsheet -> outlines.json)", () => {
  const H = ["Primary Ship", "Ship Variant", "Manufacturer"];
  test("maps variants to outline files, using the file's own spelling", () => {
    const r = buildMap([H, ["Golem OX", "Golem OX", "Drake Interplanetary"], ["100 Series", "100i", "Origin Jumpworks"], ["", "", ""]],
      ["Golem Ox.svg", "100 Series.svg", "Javalin.svg"]);
    assert.deepEqual(r.ships, [
      { variant: "Golem OX", outline: "Golem Ox", manufacturer: "Drake Interplanetary" },
      { variant: "100i", outline: "100 Series", manufacturer: "Origin Jumpworks" }
    ]);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.unused, ["Javalin"]);
  });

  test("reports missing outlines, missing manufacturers and repeated variants", () => {
    const r = buildMap([H, ["Nope", "X1", "Anvil"], ["A", "Tiburon", ""], ["A", "tiburon", "Anvil"]], ["A.svg"]);
    assert.equal(r.problems.length, 3);
    assert.match(r.problems[0], /no outline file "Nope.svg"/);
    assert.match(r.problems[1], /no manufacturer/);
    assert.match(r.problems[2], /listed twice/);
  });

  test("columns are found by heading, in any order", () => {
    const r = buildMap([["Manufacturer", "Ship Variant", "Primary Ship"], ["Aegis Dynamics", "Gladius", "Gladius"]], ["Gladius.svg"]);
    assert.equal(r.ships[0].manufacturer, "Aegis Dynamics");
  });

  test("a missing column is an error", () => {
    assert.throws(() => buildMap([["Ship", "Maker"]], []), /Primary Ship/);
  });
});

describe("ship finder", () => {
  const ships = [
    { variant: "Zeus Mk II CL", outline: "Zeus Mk II", manufacturer: "Roberts Space Industries" },
    { variant: "F7A Hornet Mk II", outline: "Hornet Mk II", manufacturer: "Anvil Aerospace" },
    { variant: "F7C Hornet Mk I", outline: "Hornet Mk I", manufacturer: "Anvil Aerospace" },
    { variant: "Hyūn", outline: "Hyun", manufacturer: "Aopoa" },
    { variant: "Cutlass Black", outline: "Cutlass", manufacturer: "Drake Interplanetary" },
    { variant: "Golem OX", outline: "Golem Ox", manufacturer: "Drake Interplanetary" }
  ];
  const find = createShipFinder(ships, { "RSI_Zeus_Special": "Zeus Mk II CL", "Big Cutlass": "Cutlass" });
  const v = (...n) => { const r = find(...n); return r && r.variant; };

  test("normalize ignores case, accents, punctuation and Mk numbering style", () => {
    assert.equal(normalize("Hyūn"), "hyun");
    assert.equal(normalize("ANVL_Hornet_F7A_Mk2"), "anvl hornet f7a mk 2");
    assert.equal(normalize("F7A Hornet Mk II"), "f7a hornet mk 2");
    assert.equal(normalize("  Zeus  MkII-CL "), "zeus mkii cl");
  });

  test("exact names, any case or accents", () => {
    assert.equal(v("zeus mk ii cl"), "Zeus Mk II CL");
    assert.equal(v("Hyun"), "Hyūn");
  });

  test("manufacturer prefixes and words in a different order", () => {
    assert.equal(v("RSI Zeus Mk II CL"), "Zeus Mk II CL");
    assert.equal(v("ANVL_Hornet_F7A_Mk2"), "F7A Hornet Mk II");
    assert.equal(v("DRAK_Cutlass_Black"), "Cutlass Black");
  });

  test("Mk I and Mk II stay apart", () => {
    assert.equal(v("ANVL_Hornet_F7C_Mk1"), "F7C Hornet Mk I");
    assert.equal(v("F7A Hornet Mk I"), null);
  });

  test("an outline name matches when no variant does", () => {
    const r = find("Golem Ox");
    assert.equal(r.outline, "Golem Ox");
    assert.equal(r.manufacturer, "Drake Interplanetary");
  });

  test("overrides win, and can name a variant or an outline", () => {
    assert.deepEqual(find("RSI_Zeus_Special"), { ...ships[0], matchedBy: "override" });
    assert.equal(find("big cutlass").outline, "Cutlass");
  });

  test("tries the class name when the display name doesn't match", () => {
    assert.equal(v("Hornet", "ANVL_Hornet_F7A_Mk2"), "F7A Hornet Mk II");
  });

  test("unknown or empty names give null", () => {
    assert.equal(find("Starfarer Gemini"), null);
    assert.equal(find("", undefined), null);
    assert.equal(find("RSI"), null);
  });
});

describe("readOutline", () => {
  test("reads the path and its box, matching the file name in any case", () => {
    fs.writeFileSync(path.join(dir, "Golem Ox.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><path d="M100 15L300 15L300 385L100 385Z"/></svg>');
    assert.deepEqual(readOutline(dir, "Golem OX"), { d: "M100 15L300 15L300 385L100 385Z", box: { x: 100, y: 15, w: 200, h: 370 } });
  });
  test("missing file or folder gives null", () => {
    assert.equal(readOutline(dir, "Nothing"), null);
    assert.equal(readOutline(path.join(dir, "nope"), "Golem Ox"), null);
  });
});

describe("generated ship list", () => {
  const listFile = path.join(__dirname, "..", "data", "outlines.json");
  const outDir = path.join(__dirname, "..", "..", "Outlines-clean");
  test("every ship in data/outlines.json has a cleaned outline", { skip: !fs.existsSync(listFile) || !fs.existsSync(outDir) }, () => {
    const { ships } = JSON.parse(fs.readFileSync(listFile, "utf8"));
    assert.ok(ships.length > 100);
    const missing = [...new Set(ships.map((s) => s.outline))].filter((o) => !readOutline(outDir, o));
    assert.deepEqual(missing, []);
  });
});

describe("gauge", () => {
  const shape = { d: "M100 15L300 15L300 385L100 385Z", box: { x: 100, y: 15, w: 200, h: 370 } };
  const rectY = (s) => Number((s.match(/<rect[^>]* y="([\d.]+)"/) || [])[1]);

  test("hull fill covers the ship from the bottom, in proportion to hull", () => {
    assert.equal(rectY(G.svg({ shape, hull: 100 })), 15);
    assert.equal(rectY(G.svg({ shape, hull: 50 })), 200);
    assert.equal(rectY(G.svg({ shape, hull: 25 })), 292.5);
  });

  test("fill colour: normal, amber below 50, red below 25", () => {
    assert.match(G.svg({ shape, hull: 50 }), /g-hull g-ok/);
    assert.match(G.svg({ shape, hull: 49.9 }), /g-hull g-warn/);
    assert.match(G.svg({ shape, hull: 24 }), /g-hull g-bad/);
  });

  test("no fill at 0% or with no hull data, and the label says so", () => {
    assert.doesNotMatch(G.svg({ shape, hull: 0 }), /<rect/);
    const s = G.svg({ shape, hull: null });
    assert.doesNotMatch(s, /<rect/);
    assert.match(s, /aria-label="Hull no data"/);
  });

  test("out-of-range hull is clamped", () => {
    assert.equal(rectY(G.svg({ shape, hull: 150 })), 15);
    assert.doesNotMatch(G.svg({ shape, hull: -5 }), /<rect/);
  });

  test("the fill is clipped to the ship outline", () => {
    const s = G.svg({ shape, hull: 60, id: "x1" });
    assert.match(s, /<clipPath id="x1"><path d="M100 15L300 15L300 385L100 385Z"\/><\/clipPath>/);
    assert.match(s, /clip-path="url\(#x1\)"/);
  });

  test("no outline: the plain stand-in shape is used", () => {
    const s = G.svg({ shape: null, hull: 80 });
    assert.ok(s.includes(G.FALLBACK.d));
    assert.match(s, /g-fallback/);
  });

  test("four shield tracks always; a level arc only where shields are up", () => {
    const s = G.svg({ shape, hull: 80, shields: { front: 100, right: 40, back: 10, left: 0 } });
    assert.equal((s.match(/class="g-track"/g) || []).length, 4);
    assert.equal((s.match(/class="g-shield /g) || []).length, 3);
    assert.match(s, /g-shield g-ok/); assert.match(s, /g-shield g-warn/); assert.match(s, /g-shield g-bad/);
    assert.equal((G.svg({ shape, shields: null }).match(/g-shield/g) || []).length, 0);
  });

  test("shield arcs are centred on their side and sized by level", () => {
    // Front, full: 70 degrees centred straight up, so both ends sit at the same height.
    const a = G.arc(G.ARC_R, 0, 70).match(/-?[\d.]+/g).map(Number);
    assert.equal(a[1], a[8]);
    assert.ok(Math.abs(a[0] - 200 + (a[7] - 200)) < 0.01, "ends mirror around the centre line");
    // Right side: centred on the horizontal line through the middle.
    const r = G.arc(G.ARC_R, 90, 35).match(/-?[\d.]+/g).map(Number);
    assert.ok(Math.abs((r[1] + r[8]) / 2 - 200) < 0.01);
  });

  test("the ship never reaches the shield arcs", () => {
    // Worst case: a ship filling its whole 370 px square, at the arc's widest angle (35 degrees off the axis).
    const half = (370 / 2) * G.SHIP_SCALE;
    const reach = half / Math.cos((35 * Math.PI) / 180);
    assert.ok(reach < G.ARC_R - G.ARC_W / 2, `ship reaches ${reach.toFixed(1)}, arcs start at ${G.ARC_R - G.ARC_W / 2}`);
  });
});

// Quantum travel: shield arcs hidden in every state but off; animation only while traveling.
{
  const { test: tq } = require("node:test");
  const aq = require("node:assert/strict");
  const Gq = require("../renderer/gauge.js");
  const A = require("../src/adapter.js");
  const sh = { front: 100, right: 100, back: 100, left: 100 };
  tq("quantum states hide the shield arcs; traveling adds the animation", () => {
    for (const st of ["off", "", undefined]) { const s = Gq.svg({ hull: 100, shields: sh, qt: st }); aq.match(s, /g-shield/); aq.match(s, /g-track/); aq.doesNotMatch(s, /qt-streak/); }
    for (const st of ["aligning", "cooldown"]) { const s = Gq.svg({ hull: 100, shields: sh, qt: st }); aq.doesNotMatch(s, /g-shield|g-track/); aq.doesNotMatch(s, /qt-streak/); }
    // Idle is the drive at rest (live: idle in SCM): arcs show, except in NAV mode.
    aq.match(Gq.svg({ hull: 100, shields: sh, qt: "idle", master: "scm" }), /g-shield/);
    aq.match(Gq.svg({ hull: 100, shields: sh, qt: "idle" }), /g-shield/);
    aq.doesNotMatch(Gq.svg({ hull: 100, shields: sh, qt: "idle", master: "nav" }), /g-shield|g-track/);
    const tr = Gq.svg({ hull: 100, shields: sh, qt: "traveling", now: 12345 });
    aq.doesNotMatch(tr, /g-shield|g-track/); aq.match(tr, /qt-streak/); aq.doesNotMatch(tr, /qt-ring/); aq.match(tr, /qt-on/); for (const c of ["#4fe6ff", "#9dffb8", "#ffffff", "#b98cff"]) aq.ok(tr.includes(c), c);
    aq.ok(tr.indexOf("qt-far") < tr.indexOf("g-hull-bg"), "far streaks behind the ship"); aq.ok(tr.indexOf("qt-near") > tr.indexOf("g-hull-bg"), "near streaks over the ship");
  });
  tq("animation delays follow the clock, so redraws don't restart it", () => {
    const d = (now) => Gq.svg({ qt: "traveling", now }).match(/animation-delay:(-?[\d.]+)s/)[1];
    aq.equal(d(0), d(900)); // first streak lasts 0.9 s: one full cycle later it is at the same point
    aq.notEqual(d(0), d(300));
  });
  tq("adapter maps the quantum travel state", () => {
    aq.deepEqual(A.adaptVehicle({ state: { quantum_travel: { state: "QUANTUM_TRAVEL_STATE_OFF", spool_ratio: 0, calibration_ratio: 0 } } }).qt, { state: "off", spool: 0, calibration: 0, dest: null, eta: null, dist: null });
    aq.equal(A.adaptVehicle({ state: { quantum_travel: { state: "QUANTUM_TRAVEL_STATE_TRAVELING" } } }).qt.state, "traveling");
    aq.equal(A.adaptVehicle({ state: { quantum_travel: { state: 3 } } }).qt.state, "aligning");
    aq.equal(A.adaptVehicle({ state: {} }).qt, undefined);
  });
}

// Button states from live data (Zeus Mk II CL, 2026-12-18).
{
  const { test: ts } = require("node:test");
  const as = require("node:assert/strict");
  const A = require("../src/adapter.js");
  const zeus = { state: { lights_enabled: false, doors: { open_state: "DOOR_OPEN_STATE_CLOSED", lock_state: "DOOR_LOCK_STATE_UNLOCKED" },
    power: { powerplants: true, engines: true, weapons: true, coolers: true, life_support: true, gravity_generators: false, sensors: true, shield_generators: true, shield_emitters: true },
    flight: { state: { is_landed: false, gear: "VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED" } } } };
  ts("button states come from the vehicle frame", () => {
    as.deepEqual(A.adaptSys(zeus), { gear: 1, lights: 0, doors: 0, lock: 0, pwr: 1, eng: 1, wpn: 1, shd: 1, cool: 1, radar: 1, flt: 1 });
    // Flt rdy: lit only with both power plant and engines on
    for (const [pp, en, want] of [[true, true, 1], [true, false, 0], [false, true, 0], [false, false, 0]])
      as.equal(A.adaptSys({ state: { power: { powerplants: pp, engines: en } } }).flt, want);
    as.equal(A.adaptSys({ state: { power: { powerplants: true } } }).flt, undefined); // engines unknown: left as it was
    // Quantum button: lit while aligning or traveling
    for (const [st, want] of [["QUANTUM_TRAVEL_STATE_OFF", 0], ["QUANTUM_TRAVEL_STATE_IDLE", 0], ["QUANTUM_TRAVEL_STATE_ALIGNING", 1], ["QUANTUM_TRAVEL_STATE_TRAVELING", 1], ["QUANTUM_TRAVEL_STATE_COOLDOWN", 0]])
      as.equal(A.adaptSys({ state: { quantum_travel: { state: st } } }).qdrive, want, st);
    const up = A.adaptSys({ state: { flight: { state: { gear: "VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING", vtol: "VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYING", transformation: 1 } },
      doors: { open_state: "DOOR_OPEN_STATE_OPENED", lock_state: "DOOR_LOCK_STATE_LOCKED" }, power: { weapons: false } } });
    as.equal(up.gear, 0); as.equal(up.vtol, 1); as.equal(up.xfrm, 0); as.equal(up.doors, 1); as.equal(up.lock, 1); as.equal(up.wpn, 0);
    as.equal(up.lights, undefined, "left out: unchanged");
    as.deepEqual(A.adapt({ vehicle: zeus }).sys.gear, 1);
    as.equal(A.adapt({ vehicle: null, actor: null }).sys, undefined);
  });
}
