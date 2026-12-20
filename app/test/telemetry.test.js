"use strict";
// Runs the gRPC client against a stand-in game server built from the same .proto file.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const grpc = require("@grpc/grpc-js");
const { createTelemetry, loadService, actionStatus } = require("../src/telemetry.js");
const { adapt } = require("../src/adapter.js");
const { loadConfig } = require("../src/config.js");

const ROOT = path.join(__dirname, "..");
const PROTO = path.resolve(ROOT, loadConfig(path.join(ROOT, "config.json")).protoFile);

function fakeGame(port, opts = {}) {
  const Service = loadService(PROTO);
  const server = new grpc.Server();
  const seen = [];
  server.addService(Service.service, {
    TelemetryStream: (call) => {
      if (opts.pass && call.metadata.get("authorization")[0] !== "Bearer " + opts.pass) { call.emit("error", { code: grpc.status.UNAUTHENTICATED, details: "bad passphrase" }); return; }
      call.write({ header: { sequence: 1 }, actor: { state: { locomotion: "ACTOR_LOCOMOTION_STATE_EVA" }, vitals: { oxygen: { current: 30, max: 60 } } } });
      call.write({ header: { sequence: 2 }, vehicle: { state: { name: "Cutlass Black", manufacturer: "Drake Interplanetary", type: "VEHICLE_TYPE_SPACESHIP", health: 0.75 } } });
    },
    ListTriggerableActions: (_c, cb) => cb(null, { actions: [{ action_name: "v_toggle_landing_system", category: "spaceship_movement", holdable: false }] }),
    TriggerGameAction: (c, cb) => {
      seen.push(c.request);
      cb(null, { status: c.request.action_name === "spam" ? "TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED" : "TRIGGER_GAME_ACTION_STATUS_OK" });
    }
  });
  return new Promise((resolve, reject) => server.bindAsync(`127.0.0.1:${port}`, grpc.ServerCredentials.createInsecure(), (e, p) => (e ? reject(e) : resolve({ server, port: p, seen }))));
}

const waitFor = (fn, ms = 8000) => new Promise((resolve, reject) => {
  const t0 = Date.now();
  (function check() { if (fn()) resolve(); else if (Date.now() - t0 > ms) reject(new Error("timed out")); else setTimeout(check, 20); })();
});

describe("telemetry client", () => {
  test("streams, lists and triggers actions", async () => {
    const game = await fakeGame(0);
    const got = [], status = [];
    const tel = createTelemetry({ address: `127.0.0.1:${game.port}`, tls: false, protoFile: PROTO, onData: (r) => got.push(r), onStatus: (s) => status.push(s) });
    try {
      await waitFor(() => got.length >= 2);
      assert.ok(status.some((s) => s.connected));
      const a = adapt(got[0]), b = adapt(got[1]);
      assert.equal(a.actor.locomotion, "eva");
      assert.equal(a.actor.vitals.oxygen, 50);
      assert.equal(b.ship.name, "Cutlass Black");
      assert.equal(b.ship.type, "spaceship");
      assert.ok(Math.abs(got[1].vehicle.state.health - 0.75) < 1e-6);
      assert.equal(got[1].actor, null); // frames the game leaves out come through as null

      const list = await tel.listActions();
      assert.equal(list[0].action_name, "v_toggle_landing_system");
      assert.deepEqual(await tel.triggerAction("v_toggle_landing_system"), { status: "ok", message: "" });
      assert.equal((await tel.triggerAction("spam", 400)).status, "rate_limited");
      assert.equal(game.seen[1].hold_ms, 400);
    } finally { tel.close(); game.server.forceShutdown(); }
  });

  test("keeps retrying until the game is there", async () => {
    // Find a free port, then start the client before the game.
    const probe = await fakeGame(0); const port = probe.port; probe.server.forceShutdown();
    const got = [], status = [];
    const tel = createTelemetry({ address: `127.0.0.1:${port}`, tls: false, protoFile: PROTO, onData: (r) => got.push(r), onStatus: (s) => status.push(s) });
    let game;
    try {
      await waitFor(() => status.some((s) => !s.connected));
      game = await fakeGame(port);
      await waitFor(() => got.length >= 1, 15000);
      assert.ok(status.some((s) => s.connected));
    } finally { tel.close(); if (game) game.server.forceShutdown(); }
  });

  test("sends the passphrase, and says so when it is wrong", async () => {
    const game = await fakeGame(0, { pass: "s3cret" });
    const good = [], badStatus = [];
    const ok = createTelemetry({ address: `127.0.0.1:${game.port}`, tls: false, passphrase: "s3cret", protoFile: PROTO, onData: (r) => good.push(r) });
    const bad = createTelemetry({ address: `127.0.0.1:${game.port}`, tls: false, passphrase: "nope", protoFile: PROTO, onData: () => {}, onStatus: (s) => badStatus.push(s) });
    try {
      await waitFor(() => good.length >= 1 && badStatus.length >= 1);
      assert.match(badStatus[0].message, /passphrase/);
    } finally { ok.close(); bad.close(); game.server.forceShutdown(); }
  });

  test("turns status names into short words", () => {
    assert.equal(actionStatus("TRIGGER_GAME_ACTION_STATUS_MAP_INACTIVE"), "map_inactive");
    assert.equal(actionStatus(undefined), "unspecified");
  });
});
