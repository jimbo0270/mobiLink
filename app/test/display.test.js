"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pickDisplay, physicalSize } = require("../src/display.js");

// Shaped like Electron's screen.getAllDisplays() entries.
const disp = (id, w, h, scale = 1, x = 0) => ({ id, size: { width: w / scale, height: h / scale }, bounds: { x, y: 0, width: w / scale, height: h / scale }, scaleFactor: scale });
const MAIN = disp(1, 2560, 1440, 1.5);
const AMPCD = disp(2, 800, 800, 1, 2560);
const WANT = { id: null, width: 800, height: 800 };

test("finds the 800 x 800 screen by size", () => {
  assert.deepEqual(pickDisplay([MAIN, AMPCD], WANT, undefined), { display: AMPCD, reason: "size" });
});

test("counts Windows scaling, so a scaled 800 x 800 panel is still found", () => {
  const scaled = disp(3, 800, 800, 1.25);
  assert.deepEqual(physicalSize(scaled), { width: 800, height: 800 });
  assert.equal(pickDisplay([MAIN, scaled], WANT).display, scaled);
});

test("the id in config.json wins, even if the size differs", () => {
  assert.equal(pickDisplay([MAIN, AMPCD], { ...WANT, id: 1 }).reason, "config");
});

test("an id in config.json that isn't connected falls back to size", () => {
  assert.equal(pickDisplay([MAIN, AMPCD], { ...WANT, id: 99 }).display, AMPCD);
});

test("the remembered display is used when it is still the right size", () => {
  const other = disp(7, 800, 800, 1, 3360);
  assert.deepEqual(pickDisplay([MAIN, AMPCD, other], WANT, 7), { display: other, reason: "remembered" });
});

test("a remembered display that is gone or the wrong size is ignored", () => {
  assert.equal(pickDisplay([MAIN, AMPCD], WANT, 99).reason, "size");
  assert.equal(pickDisplay([MAIN, AMPCD], WANT, 1).reason, "size");
});

test("returns no display when nothing is 800 x 800", () => {
  assert.deepEqual(pickDisplay([MAIN], WANT), { display: null, reason: "none" });
});
