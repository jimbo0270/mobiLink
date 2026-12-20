// gRPC client for the game's telemetry service (sc.game.telemetry.v1.GameTelemetryService).
// Plain Node: no Electron here, so tools/probe.js can use it too.
//
// - Loads the .proto from disk at run time (it is regenerated after each game patch).
// - Keeps the TelemetryStream open and reconnects when the game isn't running or the stream drops.
// - listActions() and triggerAction() wrap the other two calls. On a game without them (4.10), they report "unsupported".
"use strict";
const fs = require("fs");
const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const SERVICE = "sc.game.telemetry.v1.GameTelemetryService";

// Loader options. defaults: true fills in numbers and flags the game leaves out (protobuf leaves out 0 and false),
// while frames that are not sent come through as null and "optional" fields stay absent.
const LOADER = { keepCase: true, longs: Number, enums: String, defaults: true, oneofs: true };

function loadService(protoFile) {
  if (!fs.existsSync(protoFile)) throw new Error(`The telemetry schema file is missing: ${protoFile}. Check "protoFile" in config.json.`);
  // CIG's official schema is two files: api.proto imports "sc/game/telemetry/v1/types.proto". The import is found
  // by trying every folder above the loaded file (a one-file schema from make_proto.py has no imports).
  const includeDirs = [];
  for (let d = path.dirname(path.resolve(protoFile)); ; d = path.dirname(d)) { includeDirs.push(d); if (path.dirname(d) === d) break; }
  const def = protoLoader.loadSync(protoFile, { ...LOADER, includeDirs });
  const pkg = grpc.loadPackageDefinition(def);
  const Service = SERVICE.split(".").reduce((o, k) => (o ? o[k] : undefined), pkg);
  if (!Service) throw new Error(`${protoFile} has no ${SERVICE}. Is it the right file?`);
  return Service;
}

// opts: {address, tls, passphrase, protoFile, onData(response), onStatus({connected, message, reason}), log(text)}
// passphrase: the game's telemetry passphrase, sent as "authorization: Bearer <passphrase>". Text, or a function
// returning it (or a promise of it): then it is asked again before every connection try (src/passphrase.js).
// onStatus reason when not connected: "unreachable", "passphrase", "locked", "nopass", "ended" or "error".
function createTelemetry(opts) {
  const log = opts.log || (() => {});
  const Service = loadService(opts.protoFile);
  const creds = opts.tls ? grpc.credentials.createSsl() : grpc.credentials.createInsecure();
  const client = new Service(opts.address, creds);
  let pass = typeof opts.passphrase === "function" ? "" : opts.passphrase || "";
  const meta = () => {
    const m = new grpc.Metadata();
    if (pass) m.add("authorization", `Bearer ${pass}`);
    return m;
  };
  const refreshPass = () => typeof opts.passphrase === "function"
    ? Promise.resolve().then(opts.passphrase).then((p) => { pass = p || ""; }, (e) => log(`Passphrase lookup failed: ${e.message}`))
    : Promise.resolve();
  let call = null, timer = null, stopped = false, connected = false, retryMs = 1000, lastWhy = "";

  function status(c, message, reason) {
    if (c === connected && message === lastWhy) return;
    connected = c; lastWhy = message;
    if (opts.onStatus) opts.onStatus({ connected: c, message, reason: c ? "" : reason || "error" });
  }
  function retry(why, reason) {
    if (stopped) return;
    call = null;
    status(false, why, reason);
    clearTimeout(timer);
    timer = setTimeout(open, retryMs);
    retryMs = Math.min(retryMs * 2, 10000); // 1, 2, 4, 8, then every 10 s
  }
  function open() {
    if (stopped) return;
    refreshPass().then(openCall);
  }
  function openCall() {
    if (stopped) return;
    let c;
    try { c = client.TelemetryStream({}, meta()); }
    catch (e) { retry(e.message); return; }
    call = c;
    c.on("data", (resp) => {
      if (c !== call) return;
      if (!connected) { retryMs = 1000; status(true, "Connected"); log(`Telemetry connected to ${opts.address}.`); }
      opts.onData(resp);
    });
    c.on("error", (e) => {
      if (c !== call) return;
      const [why, reason] = streamError(e, !!pass);
      retry(why, reason);
    });
    c.on("end", () => { if (c === call) retry("Stream ended", "ended"); });
  }

  function unary(name, req, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (typeof client[name] !== "function") { reject(Object.assign(new Error(`${name} is not in this schema`), { unsupported: true })); return; }
      client[name](req, meta(), { deadline: Date.now() + (timeoutMs || 3000) }, (err, res) => {
        if (err) {
          if (err.code === grpc.status.UNIMPLEMENTED) err.unsupported = true;
          reject(err);
        } else resolve(res);
      });
    });
  }

  open();
  return {
    // [{action_name, category, holdable}]
    listActions: () => unary("ListTriggerableActions", {}, 5000).then((r) => r.actions || []),
    // Resolves {status: "ok" | "unknown_action" | ..., message}
    triggerAction: (name, holdMs) => {
      const req = { action_name: name };
      if (holdMs) req.hold_ms = holdMs;
      return unary("TriggerGameAction", req).then((r) => ({ status: actionStatus(r.status), message: r.message || "" }));
    },
    isConnected: () => connected,
    close: () => { stopped = true; clearTimeout(timer); if (call) call.cancel(); client.close(); }
  };
}

// Stream failure -> [message, reason]. Status codes as CIG's SDK documents them (docs/telemetry-service.md):
//   UNAVAILABLE        nothing listening (game not running, telemetry off), or the game has no passphrase yet
//   UNAUTHENTICATED    missing or wrong passphrase; open streams also close with it when the player regenerates it
//   RESOURCE_EXHAUSTED after a burst of wrong passphrases every call fails for up to 1 s, even with the right one
function streamError(e, hadPass) {
  const s = grpc.status;
  if (e.code === s.UNAVAILABLE) return ["Game not reachable", "unreachable"];
  if (e.code === s.UNAUTHENTICATED || e.code === s.PERMISSION_DENIED)
    return hadPass ? ["Wrong passphrase", "passphrase"] : ["No passphrase", "nopass"];
  if (e.code === s.RESOURCE_EXHAUSTED) return ["Too many wrong passphrases, waiting", "locked"];
  return [`Stream error: ${e.details || e.message}`, "error"];
}

// "TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED" -> "rate_limited"
function actionStatus(s) {
  return String(s || "TRIGGER_GAME_ACTION_STATUS_UNSPECIFIED").replace(/^TRIGGER_GAME_ACTION_STATUS_/, "").toLowerCase();
}

module.exports = { createTelemetry, loadService, actionStatus, streamError, LOADER };
