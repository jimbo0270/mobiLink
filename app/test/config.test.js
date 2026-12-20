"use strict";
const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadConfig, rendererConfig, ConfigError } = require("../src/config.js");

const SHIPPED = path.join(__dirname, "..", "config.json");
let dir;
before(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "mfd-config-")); });
after(() => { fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
function file(content) {
  const f = path.join(dir, `c${n++}.json`);
  fs.writeFileSync(f, typeof content === "string" ? content : JSON.stringify(content));
  return f;
}
function shippedWith(change) {
  const c = JSON.parse(fs.readFileSync(SHIPPED, "utf8"));
  change(c);
  return file(c);
}
function rejects(f, ...parts) {
  assert.throws(() => loadConfig(f), (e) => {
    assert.ok(e instanceof ConfigError, "should be a ConfigError");
    for (const p of parts) assert.ok(e.message.includes(p), `message should mention ${JSON.stringify(p)}:\n${e.message}`);
    return true;
  });
}

describe("loadConfig", () => {
  test("the shipped config.json loads without problems", () => {
    const c = loadConfig(SHIPPED);
    assert.equal(c.grpc.address, "127.0.0.1:2942");
    assert.equal(c.chordMs, 80);
    assert.equal(c.chords.length, 4); // three power toggles and the salvage spacing axis
    assert.equal(c.themes.length, 19);
    assert.equal(c.themes[0].id, "default");
  });

  test("an empty file object gets all the defaults", () => {
    const c = loadConfig(file({}));
    assert.equal(c.mock, true);
    assert.equal(c.display.width, 800);
    assert.deepEqual(c.pad.buttons.G, [26]);
    assert.equal(c.themes[0].acc, "#4fd1e8");
  });

  test("a partial section keeps the other defaults", () => {
    const c = loadConfig(file({ grpc: { tls: true }, display: { id: 5 } }));
    assert.equal(c.grpc.address, "127.0.0.1:2942");
    assert.equal(c.grpc.tls, true);
    assert.equal(c.display.id, 5);
    assert.equal(c.display.height, 800);
  });

  test("accepts a file saved with a byte-order mark (Notepad)", () => {
    const c = loadConfig(file("﻿" + JSON.stringify({ clock24h: true })));
    assert.equal(c.clock24h, true);
  });

  test("a missing file says so", () => {
    rejects(path.join(dir, "nope.json"), "missing");
  });

  test("a typing mistake gets a plain message", () => {
    rejects(file('{ "mock": true, }'), "typing mistake", "missing comma");
  });

  test("a bad colour names the theme and the colour", () => {
    rejects(shippedWith((c) => { c.themes[4].acc = "yellow"; }), '"drake"', '"acc"');
  });

  test("the default theme needs every colour", () => {
    rejects(shippedWith((c) => { delete c.themes[0].warn; }), "default theme", '"warn"');
  });

  test("a bad match pattern is reported", () => {
    rejects(shippedWith((c) => { c.themes[1].match = "anvil("; }), "not a valid pattern");
  });

  test("a chord needs two different buttons and exactly one action", () => {
    rejects(shippedWith((c) => { c.chords[0].k = ["Wpn up"]; }), "Chord 1", "two button labels");
    rejects(shippedWith((c) => { c.chords[1].k = ["Eng up", "Eng up"]; }), "Chord 2", "must be different");
    rejects(shippedWith((c) => { c.chords[2].go = 1; }), "Chord 3", "exactly one");
  });

  test("chordMs must be a sensible number", () => {
    rejects(shippedWith((c) => { c.chordMs = "80"; }), "chordMs");
    rejects(shippedWith((c) => { c.chordMs = 5000; }), "chordMs");
  });

  test("grpc address must have a port", () => {
    rejects(shippedWith((c) => { c.grpc.address = "127.0.0.1"; }), "grpc.address");
  });

  test("outline overrides must map names to names", () => {
    rejects(shippedWith((c) => { c.outlines.overrides = { "RSI_Zeus_CL": 5 }; }), "outlines.overrides");
    rejects(shippedWith((c) => { c.outlines.dir = ""; }), "outlines.dir");
  });

  test("pad base must be 0 or 1", () => {
    rejects(shippedWith((c) => { c.pad.base = 2; }), "pad.base");
  });

  test("lists every problem at once", () => {
    rejects(shippedWith((c) => { c.mock = "yes"; c.clock24h = 1; }), "2 problems", '"mock"', '"clock24h"');
  });
});

describe("rendererConfig", () => {
  test("gives the screen only what it needs", () => {
    const r = rendererConfig(loadConfig(SHIPPED), { padDebug: true });
    assert.deepEqual(Object.keys(r).sort(), ["bootMs", "chordMs", "chords", "clock24h", "footButtons", "mock", "opShips", "pad", "padDebug", "powerUp", "speedMaxMph", "startup", "startupMs", "themes"]);
  });
});
