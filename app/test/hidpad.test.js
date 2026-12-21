"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const HP = require("../renderer/hidpad.js");

const BTN = (n) => (9 << 16) | n;          // HID usage: button page 9
const X = (1 << 16) | 0x30;                // generic desktop X axis

// A joystick like the AMPCD: report 1 = 28 buttons (1 bit each), 4 padding bits, then a 16-bit axis.
const ampcd = [{
  usagePage: 1, usage: 4, children: [],
  inputReports: [{ reportId: 1, items: [
    { isRange: true, usageMinimum: BTN(1), usageMaximum: BTN(28), usages: [], reportSize: 1, reportCount: 28, isConstant: false, isArray: false },
    { isRange: false, usages: [], reportSize: 4, reportCount: 1, isConstant: true },
    { isRange: false, usages: [X], reportSize: 16, reportCount: 1, isConstant: false, isArray: false }
  ] }]
}];

function bytesFor(buttons, len = 6) {
  const b = new Uint8Array(len);
  buttons.forEach((n) => { const bit = n - 1; b[bit >> 3] |= 1 << (bit & 7); });
  return b;
}

describe("WebHID button layout (hidpad.js)", () => {
  test("finds 28 buttons in report 1, numbered by usage", () => {
    const lay = HP.layout(ampcd);
    assert.deepEqual(Object.keys(lay), ["1"]);
    assert.equal(lay[1].length, 28);
    assert.deepEqual(lay[1][0], { bit: 0, size: 1, button: 1 });
    assert.deepEqual(lay[1][27], { bit: 27, size: 1, button: 28 });
  });

  test("reads pressed buttons, including the GAIN and CONT buttons past 24", () => {
    const lay = HP.layout(ampcd);
    assert.deepEqual(HP.pressed(lay[1], bytesFor([])), []);
    assert.deepEqual(HP.pressed(lay[1], bytesFor([1, 8, 9, 20, 26, 28])), [1, 8, 9, 20, 26, 28]);
  });

  test("the axis bytes don't count as buttons", () => {
    const lay = HP.layout(ampcd);
    const b = bytesFor([]); b[4] = 0xff; b[5] = 0xff;
    assert.deepEqual(HP.pressed(lay[1], b), []);
  });

  test("buttons after an axis get the right bit position", () => {
    const c = [{ children: [], inputReports: [{ reportId: 2, items: [
      { usages: [X], reportSize: 16, reportCount: 1 },
      { isRange: true, usageMinimum: BTN(1), usageMaximum: BTN(8), reportSize: 1, reportCount: 8 }
    ] }] }];
    const lay = HP.layout(c);
    assert.equal(lay[2][0].bit, 16);
    assert.deepEqual(HP.pressed(lay[2], Uint8Array.from([0xff, 0xff, 0b00000101])), [1, 3]);
  });

  test("buttons in a child collection are found", () => {
    const c = [{ children: ampcd, inputReports: [] }];
    assert.equal(HP.layout(c)[1].length, 28);
  });

  test("array-style buttons report the pressed index", () => {
    const c = [{ children: [], inputReports: [{ reportId: 0, items: [
      { isRange: true, isArray: true, usageMinimum: BTN(1), usageMaximum: BTN(32), logicalMinimum: 1, reportSize: 8, reportCount: 2 }
    ] }] }];
    const lay = HP.layout(c);
    assert.deepEqual(HP.pressed(lay[0], Uint8Array.from([5, 0])), [5]);
    assert.deepEqual(HP.pressed(lay[0], Uint8Array.from([0, 0])), []);
  });

  test("a device without buttons has none", () => {
    const c = [{ children: [], inputReports: [{ reportId: 1, items: [{ usages: [X], reportSize: 16, reportCount: 1 }] }] }];
    assert.equal(HP.hasButtons(c), false);
    assert.equal(HP.hasButtons(ampcd), true);
  });

  test("only newly pressed buttons fire", () => {
    assert.deepEqual(HP.newlyPressed(undefined, [3]), [3]);
    assert.deepEqual(HP.newlyPressed([3], [3, 4]), [4]);
    assert.deepEqual(HP.newlyPressed([3, 4], [4]), []);
  });

  test("a short report doesn't throw", () => {
    const lay = HP.layout(ampcd);
    assert.deepEqual(HP.pressed(lay[1], Uint8Array.from([1])), [1]);
  });
});
