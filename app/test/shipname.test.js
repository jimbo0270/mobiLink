"use strict";
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const C = require("../renderer/core.js"), { createShipFinder } = require("../src/outlines");
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8")).ships;
const ships = read("outlines.json"), ground = read("ground-vehicles.json");

test("the screen shows the ship's name without its manufacturer", () => {
  for (const [full, name] of [["Consolidated Outland Nomad", "Nomad"], ["C.O. Nomad", "Nomad"], ["CO Mustang Alpha", "Mustang Alpha"], ["Kruger L-21 Wolf", "L-21 Wolf"], ["RSI Zeus Mk II CL", "Zeus Mk II CL"], ["Gatac Hyun", "Hyun"], ["Crusader C2 Hercules", "C2 Hercules"], ["Nomad", "Nomad"], ["Corsair", "Corsair"], ["Drake", "Drake"], ["", ""], [undefined, ""]])
    assert.equal(C.shipLabel(full), name);
});
test("no ship or vehicle in the lists loses part of its own name", () => {
  for (const s of [...ships, ...ground]) assert.equal(C.shipLabel(s.variant), s.variant);
});
test("every ship is found by its manufacturer's full name plus its own, and shows its own", () => {
  const find = createShipFinder(ships);
  for (const s of ships.filter((x) => x.manufacturer)) {
    const full = s.manufacturer + " " + s.variant, hit = find(full);
    assert.equal(hit && hit.outline, s.outline, full); assert.equal(C.shipLabel(full), s.variant);
  }
  assert.equal(find("C.O. Nomad").variant, "Nomad");
});

test("demo flight indicators don't share an object, so live data can set each lamp by itself", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "renderer", "mfd.js"), "utf8");
  const body = src.match(/S\.ship\.ifcs=(\{coupled:[\s\S]*?\}\});/)[1], on = src.match(/var on=(function\(\)\{return \{enabled:true,active:true\}\});/)[1];
  const S = { ifcs: new Function("t", "on", "return " + body)(0, new Function("return " + on)()) };
  C.merge(S, { ifcs: { speedLimiter: { enabled: false, active: false } } });
  assert.equal(S.ifcs.speedLimiter.enabled, false);
  for (const k of ["stability", "esp"]) assert.deepEqual(S.ifcs[k], { enabled: true, active: true }, k);
});
