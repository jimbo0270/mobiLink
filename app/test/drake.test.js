// Drake Ship page (renderer/drake.js): readings to flap text, drums, pixel ship and shields, gliding values.
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const DK = require("../renderer/drake.js"), G = require("../renderer/gauge.js");
const { readOutline } = require("../src/outlines");
const cells = (p) => (p.match(/M/g) || []).length;

describe("Drake Ship page", () => {
  test("flap text always has the same length", () => {
    assert.equal(DK.speedText(240.4), "0240"); assert.equal(DK.speedText(-3), "0003"); assert.equal(DK.speedText(null), "----");
    const ft = (f) => DK.feetText(f / G.FT);
    assert.equal(ft(47391), "47391"); assert.equal(ft(120), "00120"); assert.equal(ft(-120), "-0120"); assert.equal(ft(328000), "0328k");
    assert.equal(ft(99999.7), "0100k");
    assert.equal(DK.feetText(3.4e11), "-----"); assert.equal(DK.feetText(null), "-----"); // space: nonsense or nothing
    for (const f of [0, 9, -9999, 99999, 100000, 9999000]) assert.equal(ft(f).length, 5);
    assert.equal(DK.vsText(-850), "2789"); assert.equal(DK.vsText(9e9), "9999");
    assert.equal(DK.pctText(18.2), "018"); assert.equal(DK.pctText(100), "100"); assert.equal(DK.pctText(undefined), "---");
    assert.equal(DK.gText(0.94), " 0.9"); assert.equal(DK.gText(12.44), "12.4"); assert.equal(DK.gText(null), "--.-"); assert.equal(DK.gText(500), "99.9");
    assert.equal(DK.airText(1.2), "1.20"); assert.equal(DK.airText(null), "-.--");
  });

  test("altitude drum counts hundreds when low, thousands otherwise", () => {
    assert.equal(DK.altUnit(47000, 40000), 1000);
    assert.equal(DK.altUnit(9000, 8000), 100);
    assert.equal(DK.altUnit(25000, 1200), 100);   // over high ground
    assert.equal(DK.altUnit(150000, 5000), 1000); // hundreds would need four digits
    assert.equal(DK.altUnit(9000, null), 100);
  });

  test("drum: the reading is at the needle, higher numbers above, squashed towards the edge", () => {
    const it = DK.drumItems(24, false), mid = it.find((q) => q.k === 24), up = it.find((q) => q.k === 25), up2 = it.find((q) => q.k === 26);
    assert.deepEqual([mid.y, mid.s], [0, 1]);
    assert.ok(up.y > 0 && up2.y > up.y && up2.s < up.s && up.s < 1);
    assert.ok(up2.y - up.y < up.y);
    // Turning is continuous: a hair before and after a number, the picture is the same.
    const a = DK.drumItems(24.9999, false).filter((q) => q.s > 0), b = DK.drumItems(25.0001, false).filter((q) => q.s > 0);
    for (const q of a) { const r = b.find((x) => x.k === q.k); if (r) assert.ok(Math.abs(q.y - r.y) <= 0.2); }
  });

  test("dials and meters stay on their scales", () => {
    assert.equal(DK.dialAngle(0), -130); assert.equal(DK.dialAngle(1), 130); assert.equal(DK.dialAngle(3), 130); assert.equal(DK.dialAngle(-1), -130);
    assert.equal(DK.meterX(-5), DK.meterX(0)); assert.equal(DK.meterX(140), DK.meterX(100));
  });

  test("hull light drops from the nose to the tail", () => {
    const r = DK.raster(G.FALLBACK);
    assert.ok(r.cells > 200);
    assert.equal(DK.litFrom(r, 100), r.top); assert.equal(DK.litFrom(r, 0), r.bottom + 1);
    assert.ok(DK.litFrom(r, 50) > r.top && DK.litFrom(r, 50) < r.bottom);
    assert.ok(DK.litFrom(r, null) > r.bottom); // no data: nothing lit
  });

  test("shield arcs: lit part follows the level, pixels never lost", () => {
    for (const f of ["front", "right", "back", "left"]) {
      const full = DK.shieldPaths(f, 100), half = DK.shieldPaths(f, 50), none = DK.shieldPaths(f, 0);
      assert.equal(cells(full[1]), 0); assert.equal(cells(none[0]), 0);
      assert.ok(cells(half[0]) > 0 && cells(half[0]) < cells(full[0]));
      assert.equal(cells(half[0]) + cells(half[1]), cells(full[0]));
    }
  });

  test("every cleaned outline makes a pixel ship that fits the screen", () => {
    const dir = path.join(__dirname, "..", "..", "Outlines-clean"), files = fs.readdirSync(dir).filter((f) => f.endsWith(".svg"));
    assert.ok(files.length > 100);
    for (const f of files) {
      const r = DK.raster(readOutline(dir, f.slice(0, -4)));
      assert.ok(r.cells >= 40, f + ": only " + r.cells + " pixels"); assert.ok(r.top >= 0 && r.bottom < 52, f);
    }
  });

  test("values glide between readings and stop on the last one", () => {
    const g = DK.glide();
    DK.aim(g, 100, 0); assert.equal(g.val, 100); assert.equal(DK.step(g, 1), false); // first reading: straight there
    DK.aim(g, 200, 100); assert.equal(DK.step(g, 150), true); assert.ok(g.val > 100 && g.val < 200);
    assert.equal(DK.step(g, 400), false); assert.equal(g.val, 200);
    DK.aim(g, null, 500); assert.equal(g.val, null);
    DK.aim(g, 5, 600); assert.equal(g.val, 5); // back after a gap: no spin from the old value
  });

  test("markup has each moving part once", () => {
    const keys = [...DK.html().matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(keys).size, keys.length);
    for (const k of ["spd", "alt", "spdf", "altf", "hull1", "on_front", "gp", "fuel", "qfuel", "mode", "l_coupled"]) assert.ok(keys.includes(k), k);
  });

  test("each cockpit page belongs to its own theme", () => {
    const c = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
    assert.deepEqual(c.themes.filter((t) => t.cockpit).map((t) => [t.id, t.cockpit]), [["anvil", "anvil"], ["rsi", "rsi"], ["aegis", "aegis"], ["drake", "drake"], ["misc", "misc"], ["origin", "origin"], ["crusader", "crusader"], ["mirai", "mirai"], ["argo", "argo"], ["esperia", "esperia"], ["co", "outland"], ["kruger", "kruger"], ["gatac", "gatac"], ["aopoa", "aopoa"], ["banu", "banu"]]);
  });
});
