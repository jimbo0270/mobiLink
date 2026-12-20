"use strict";
// Changes from CIG's documented schema (StarDeck / Star Citizen SDK, 2026-12-19): shield face order,
// passphrase from the game profile, stream error reasons, and the two-file official .proto.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const grpc = require("@grpc/grpc-js");
const { shieldFaces, adaptVehicle } = require("../src/adapter.js");
const G = require("../renderer/gauge.js");
const PP = require("../src/passphrase.js");
const { streamError, loadService } = require("../src/telemetry.js");

describe("shield faces (order Front, Back, Left, Right)", () => {
  test("four faces go to their own sides", () => {
    assert.deepEqual(shieldFaces({ level: 0.5, faces: [1, 0.75, 0.5, 0.25] }), { front: 100, back: 75, left: 50, right: 25 });
  });
  test("two faces: front and back; the sides don't exist", () => {
    assert.deepEqual(shieldFaces({ level: 0.5, faces: [0.4, 0.6] }), { front: 40, back: 60, left: null, right: null });
  });
  test("one face (bubble) or no faces: the same value on every side", () => {
    assert.deepEqual(shieldFaces({ level: 0.3, faces: [0.9] }), { front: 90, right: 90, back: 90, left: 90 });
    assert.deepEqual(shieldFaces({ level: 0.3, faces: [] }), { front: 30, right: 30, back: 30, left: 30 });
    assert.equal(shieldFaces({ faces: [] }), null);
  });
  test("the adapter uses them", () => {
    assert.deepEqual(adaptVehicle({ state: { shields: { level: 0.5, faces: [1, 0, 0.5, 0.5] } } }).shields, { front: 100, back: 0, left: 50, right: 50 });
  });
  test("the gauge leaves out arcs for sides the ship doesn't have", () => {
    const two = G.svg({ hull: 100, shields: { front: 40, back: 60, left: null, right: null } });
    assert.equal((two.match(/g-track/g) || []).length, 2);
    assert.equal((two.match(/g-shield/g) || []).length, 2);
    const none = G.svg({ hull: 100, shields: null }); // no data: all four empty tracks
    assert.equal((none.match(/g-track/g) || []).length, 4);
    const down = G.svg({ hull: 100, shields: { front: 0, back: 0, left: 0, right: 0 } }); // all down: four empty tracks
    assert.equal((down.match(/g-track/g) || []).length, 4);
    assert.equal((down.match(/g-shield/g) || []).length, 0);
  });
});

describe("passphrase from the game profile", () => {
  const xml = (rows) => `<?xml version="1.0"?>\n<Attributes Version="1">\n ${rows}\n</Attributes>\n`;
  test("reads and unescapes the attribute; refuses bad values", () => {
    assert.equal(PP.passphraseIn(xml('<Attr name="Other" value="x"/> <Attr name="GameTelemetryPassphrase" value="pilot&amp;vanguard"/>')), "pilot&vanguard");
    assert.equal(PP.passphraseIn(xml('<Attr name="GameTelemetryPassphrase" value="  "/>')), null);
    assert.equal(PP.passphraseIn(xml('<Attr name="GameTelemetryPassphrase" value="pilot-é"/>')), null);
    assert.equal(PP.passphraseIn(xml('<Attr name="GameTelemetryPassphrase" value="' + "a".repeat(129) + '"/>')), null);
    assert.equal(PP.passphraseIn("<Attributes><Attr name=\"Game"), null);
  });

  function fakeInstall() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "mfd-pass-"));
    const put = (channel, client, pass, ageS) => {
      const dir = path.join(root, channel, "USER", "Client", String(client), "Profiles", "default");
      fs.mkdirSync(dir, { recursive: true });
      const f = path.join(dir, "attributes.xml");
      fs.writeFileSync(f, xml(pass ? `<Attr name="GameTelemetryPassphrase" value="${pass}"/>` : '<Attr name="Other" value="1"/>'));
      const t = Date.now() / 1000 - ageS; fs.utimesSync(f, t, t);
    };
    return { root, put, dir: (c) => path.join(root, c) };
  }

  test("the newest profile with a passphrase wins, across folders", () => {
    const g = fakeInstall();
    g.put("LIVE", 0, "old-live-words", 500);
    g.put("PTU", 0, "new-ptu-words", 10);
    g.put("PTU", 1, "", 1); // newest, but no passphrase
    assert.deepEqual(PP.findPassphrase([g.dir("LIVE"), g.dir("PTU")]).passphrase, "new-ptu-words");
    assert.equal(PP.findPassphrase([g.dir("NONE")]), null);
  });

  test("auto mode reads it again each time (picks up a regenerated one); a written one is used as is", async () => {
    const g = fakeInstall();
    g.put("LIVE", 0, "first-three-words", 100);
    const src = PP.createPassphraseSource({ configured: "auto", gameDirs: [g.dir("LIVE")], runningGameRoots: async () => [] });
    assert.equal(src.auto, true);
    assert.equal(await src.get(), "first-three-words");
    g.put("LIVE", 0, "second-three-words", 0);
    assert.equal(await src.get(), "second-three-words");
    const fixed = PP.createPassphraseSource({ configured: " typed-in-words ", gameDirs: [g.dir("LIVE")] });
    assert.equal(fixed.auto, false);
    assert.equal(await fixed.get(), "typed-in-words");
    const empty = PP.createPassphraseSource({ configured: "", gameDirs: [g.dir("NONE")], runningGameRoots: async () => [] });
    assert.equal(await empty.get(), "");
  });

  test("the running game's folder is two levels above its exe", () => {
    assert.equal(PP.channelRoot(path.join("S:", "SC", "LIVE", "Bin64", "StarCitizen.exe")), path.join("S:", "SC", "LIVE"));
  });
});

describe("stream errors", () => {
  test("each status code gets its own reason", () => {
    assert.deepEqual(streamError({ code: grpc.status.UNAVAILABLE }, true), ["Game not reachable", "unreachable"]);
    assert.deepEqual(streamError({ code: grpc.status.UNAUTHENTICATED }, true), ["Wrong passphrase", "passphrase"]);
    assert.deepEqual(streamError({ code: grpc.status.UNAUTHENTICATED }, false), ["No passphrase", "nopass"]);
    assert.equal(streamError({ code: grpc.status.RESOURCE_EXHAUSTED }, true)[1], "locked");
    assert.equal(streamError({ code: grpc.status.INTERNAL, details: "x" }, true)[1], "error");
  });
});

describe("CIG's official schema", () => {
  test("api.proto loads with its imported types.proto", () => {
    const S = loadService(path.join(__dirname, "..", "..", "proto-cig", "sc", "game", "telemetry", "v1", "api.proto"));
    assert.deepEqual(Object.keys(S.service).sort(), ["ListTriggerableActions", "TelemetryStream", "TriggerGameAction"]);
  });
});
