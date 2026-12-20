// Telemetry probe: connects to the game, prints a short summary every 2 seconds, and records real values.
//   npm run probe              (stop with Ctrl+C)
//   npm run probe -- --address 127.0.0.1:12345   (try another address than config.json's)
// Writes:
//   data/actions.json          the game's ListTriggerableActions list (name, category, holdable)
//   data/telemetry-log.jsonl   one full stream response per second, plus every response that has events, one JSON per line
// Settings (address, TLS, .proto file) come from config.json.
"use strict";
const fs = require("fs");
const path = require("path");
const { loadConfig } = require("../src/config");
const { createTelemetry } = require("../src/telemetry");
const { createPassphraseSource } = require("../src/passphrase");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const config = loadConfig(path.join(ROOT, "config.json"));
const ai = process.argv.indexOf("--address");
if (ai > 0 && process.argv[ai + 1]) config.grpc.address = process.argv[ai + 1];
const protoFile = path.resolve(ROOT, config.protoFile);
const LOG = path.join(DATA, "telemetry-log.jsonl");
const ACTIONS = path.join(DATA, "actions.json");

fs.mkdirSync(DATA, { recursive: true });
const out = fs.createWriteStream(LOG, { flags: "a" });
console.log(`Connecting to ${config.grpc.address} (${config.grpc.tls ? "TLS" : "no TLS"}), schema ${path.basename(protoFile)}`);
console.log(`Recording to ${LOG}. Press Ctrl+C to stop.\n`);

let latest = {}, count = 0, lastSave = 0, gotActions = false;
const pick = (o, ...keys) => keys.reduce((v, k) => (v == null ? v : v[k]), o);
const g = (x) => (x ? `${round(x.current)}/${round(x.max)}` : "-");
const round = (v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v);

const tel = createTelemetry({
  address: config.grpc.address,
  tls: config.grpc.tls,
  passphrase: createPassphraseSource({ configured: config.grpc.passphrase, gameDirs: config.grpc.gameDirs, log: (t) => console.log(t) }).get,
  protoFile,
  log: (t) => console.log(t),
  onStatus: (s) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${s.message}`);
    if (s.connected && !gotActions) saveActions();
  },
  onData: (resp) => {
    count++;
    // Keep the latest copy of each frame (a response can leave frames out).
    for (const k of Object.keys(resp)) if (resp[k] != null) latest[k] = resp[k];
    const now = Date.now();
    const hasEvents = resp.events && resp.events.events && resp.events.events.length;
    if (now - lastSave >= 1000 || hasEvents) {
      lastSave = now;
      out.write(JSON.stringify({ t: new Date(now).toISOString(), resp }) + "\n");
    }
    if (hasEvents) console.log("  EVENTS:", resp.events.events.map((e) => e.type).join(", "));
  }
});

function saveActions() {
  tel.listActions().then((list) => {
    gotActions = true;
    list.sort((a, b) => (a.category + a.action_name).localeCompare(b.category + b.action_name));
    fs.writeFileSync(ACTIONS, JSON.stringify(list, null, 2));
    console.log(`Saved ${list.length} triggerable actions to ${ACTIONS}`);
  }, (e) => {
    if (e.unsupported) { gotActions = true; console.log("This game version has no ListTriggerableActions (needs 5.0)."); }
    else console.log(`Could not list actions yet: ${e.details || e.message}`);
  });
}

// Summary every 2 seconds
setInterval(() => {
  if (!count) return;
  const v = pick(latest, "vehicle", "state") || {}, a = latest.actor || {}, vit = a.vitals || {}, env = a.environment || {}, st = a.state || {};
  const game = latest.game || {};
  console.log(`\n--- ${new Date().toLocaleTimeString()}  ${count} responses so far`);
  console.log(`game     state=${game.state || "-"} menu_open=${game.menu_open} mode=${game.game_mode || "-"}`);
  console.log(`player   locomotion=${st.locomotion || "-"} role=${st.crew_role || "-"} seat="${st.seat_name || ""}" operator=${st.operator_mode || "-"}`);
  console.log(`vitals   health=${g(vit.health)} oxygen=${g(vit.oxygen)} hunger=${g(vit.hunger)} thirst=${g(vit.thirst)} bodyTemp=${g(vit.body_temperature)} hr=${round(vit.heart_rate)} gravity=${round(vit.gravity)} pressure=${round(vit.pressure)}`);
  console.log(`env      temp=${round(env.external_temperature)} radiation=${round(env.ambient_radiation_rate)} breathable=${env.breathable_atmosphere}`);
  if (v.name || v.class_name) {
    const ins = pick(v, "flight", "instruments") || {};
    console.log(`vehicle  name="${v.name}" class="${v.class_name}" maker="${v.manufacturer}" type=${v.type}`);
    console.log(`         health=${round(v.health)} shields=${v.shields ? round(v.shields.level) + " faces=[" + (v.shields.faces || []).map(round).join(", ") + "]" : "-"}`);
    console.log(`         speed=${round(ins.speed)} hydrogen=${round(ins.hydrogen_fuel)} quantum=${round(ins.quantum_fuel)} altitude=${round(ins.altitude)}`);
  }
}, 2000);

process.on("SIGINT", () => {
  console.log(`\nStopped. ${count} responses received. Log: ${LOG}`);
  tel.close(); out.end(() => process.exit(0));
});
