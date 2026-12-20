"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const DG = require("../renderer/diagnostics.js");
const A = require("../src/adapter.js");
const cfg = require("../config.json");

const good = { fps: 60, frameMs: 16.7, mainMs: 12, renderMs: 9, gpuMs: 15, vramUsed: 9000, vramBudget: 12000, ping: 40, loss: 0, kbpsIn: 800, kbpsOut: 90,
  serverFps: 25, serverMinMs: 30, serverMaxMs: 60, hitches: 0, shard: "USE1B-005", universeMs: 0 };

describe("Diagnostics page", () => {
  test("opened by AMPCD button 24 (top-right rocker, up)", () => {
    assert.equal(cfg.pad.extra["24"], "mfd:diagnostics");
  });
  test("verdict: where the lag comes from", () => {
    assert.equal(DG.verdict(good).t, "All good");
    assert.equal(DG.verdict({ ...good, serverFps: 4 }).t, "Game server struggling");
    assert.equal(DG.verdict({ ...good, ping: 300 }).t, "Connection problem");
    assert.equal(DG.verdict({ ...good, loss: 8 }).lvl, "bad");
    assert.equal(DG.verdict({ ...good, fps: 15 }).s, "Limited by GPU");
    assert.equal(DG.verdict({ ...good, serverFps: 10 }).lvl, "warn");
    assert.equal(DG.limiter({ mainMs: 20, renderMs: 9, gpuMs: null }), "CPU (main thread)");
  });
  test("page: values, levels, and no data", () => {
    const p = DG.page({ ...good, ping: 200, loss: null, gpuMs: null });
    assert.match(p.html, /dg-big dg-ok">60<span class="unit">fps/); assert.match(p.html, /dg-big dg-warn">200/);
    assert.match(p.html, /USE1B-005/); assert.match(p.html, /8\.8 \/ 11\.7<span class="unit">GB/);
    assert.doesNotMatch(p.html, /NaN|undefined/);
    const n = DG.page(null);
    assert.match(n.html, /Debug Info/); assert.equal(n.sub, "No data");
  });
  test("adapter: game.debug -> debug, null when the game frame has none", () => {
    const out = A.adapt({ game: { state: "GAME_STATE_IN_GAME", debug: { fps: 55.5, frame_time_ms: 18, main_thread_ms: 11, render_thread_ms: 8,
      vram: { used_mb: 8000, budget_mb: 12000 }, network: { ping_ms: 42, packet_loss_percent: 0.5, bits_per_second_in: 900000, bits_per_second_out: 80000 },
      server: { fps: 22, min_frame_time_ms: 30, max_frame_time_ms: 70, hitch_count: 2 }, universe_time_unix_ms: "1797777000000", shard_name: "USE1B-005" } } });
    assert.equal(out.debug.fps, 55.5); assert.equal(out.debug.gpuMs, null); assert.equal(out.debug.kbpsIn, 900);
    assert.equal(out.debug.serverFps, 22); assert.equal(out.debug.hitches, 2); assert.equal(out.debug.universeMs, 1797777000000);
    assert.equal(A.adapt({ game: { state: "GAME_STATE_IN_GAME" } }).debug, null);
    assert.equal(A.adapt({ vehicle: {} }).debug, undefined);
  });
});
