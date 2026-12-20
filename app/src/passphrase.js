// Finds the game's telemetry passphrase, so it needn't be copied into config.json (and copied again after
// "Regenerate"). The game saves it in the player profile as
//   <channel root>\USER\Client\<n>\Profiles\default\attributes.xml   <Attr name="GameTelemetryPassphrase" value="..."/>
// where the channel root is the folder holding Bin64\StarCitizen.exe (e.g. ...\StarCitizen\LIVE). Same place
// CIG's StarDeck plugin reads it from (crates/sc-streamdeck/src/game_install.rs).
//
// Roots searched: the running game's own folder first, then config "gameDirs". The newest profile file that
// holds a valid passphrase wins (LIVE and PTU each keep their own).
// Plain Node, no Electron, so tools/probe.js can use it too.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const ATTR = "GameTelemetryPassphrase";
const MAX = 128; // the game refuses a longer one

// Default install folders (the RSI Launcher's default). The user's own go in config "gameDirs".
const DEFAULT_DIRS = [
  "C:\\Program Files\\Roberts Space Industries\\StarCitizen\\LIVE",
  "C:\\Program Files\\Roberts Space Industries\\StarCitizen\\PTU",
  "C:\\Program Files\\Roberts Space Industries\\StarCitizen\\EPTU"
];

// A pasted or saved passphrase: trimmed, printable ASCII, at most 128 characters. Otherwise null.
function cleanPassphrase(s) {
  if (typeof s !== "string") return null;
  const t = s.trim();
  return t && t.length <= MAX && /^[\x20-\x7e]+$/.test(t) ? t : null;
}

function unescapeXml(s) {
  return s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k === "lt") return "<"; if (k === "gt") return ">"; if (k === "quot") return '"'; if (k === "apos") return "'"; if (k === "amp") return "&";
    return String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

// The passphrase in one attributes.xml text, or null.
function passphraseIn(xml) {
  const re = /<Attr\b([^>]*)\/?>/gi;
  let m;
  while ((m = re.exec(String(xml)))) {
    const name = /\bname\s*=\s*"([^"]*)"/i.exec(m[1]);
    if (!name || name[1] !== ATTR) continue;
    const value = /\bvalue\s*=\s*"([^"]*)"/i.exec(m[1]);
    return value ? cleanPassphrase(unescapeXml(value[1])) : null;
  }
  return null;
}

// Case-insensitive child folder or file (the game writes USER, Client, ... in any case).
function child(dir, name) {
  try { const e = fs.readdirSync(dir).find((n) => n.toLowerCase() === name.toLowerCase()); return e ? path.join(dir, e) : null; }
  catch { return null; }
}

// Every client's default profile under a channel root.
function profileFiles(root) {
  const clients = child(root, "USER") && child(child(root, "USER"), "Client");
  if (!clients) return [];
  let names = [];
  try { names = fs.readdirSync(clients); } catch { return []; }
  const out = [];
  for (const n of names) {
    const prof = child(path.join(clients, n), "Profiles");
    const def = prof && child(prof, "default");
    const file = def && child(def, "attributes.xml");
    if (file) out.push(file);
  }
  return out;
}

// {passphrase, file} from the newest profile under the roots that holds one, or null.
function findPassphrase(roots) {
  let best = null;
  for (const root of roots) {
    for (const file of profileFiles(root)) {
      let st, xml;
      try { st = fs.statSync(file); xml = fs.readFileSync(file, "utf8"); } catch { continue; }
      const p = passphraseIn(xml);
      if (p && (!best || st.mtimeMs > best.mtime)) best = { passphrase: p, file, mtime: st.mtimeMs };
    }
  }
  return best && { passphrase: best.passphrase, file: best.file };
}

// The channel root is two folders above ...\Bin64\StarCitizen.exe.
function channelRoot(exe) { return path.dirname(path.dirname(exe)); }

// Channel roots of the running game (Windows only; [] elsewhere or on failure). StarCitizen.exe usually hides its
// path (seen on LIVE 2026-12-19, probably the anti-cheat), so StarCitizen_Launcher.exe is used too: it sits in the
// channel root itself (e.g. C:\Program Files\Roberts Space Industries\StarCitizen\LIVE\StarCitizen_Launcher.exe).
function runningGameRoots() {
  if (process.platform !== "win32") return Promise.resolve([]);
  return new Promise((resolve) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
      "Get-Process -Name StarCitizen,StarCitizen_Launcher -ErrorAction SilentlyContinue | Where-Object { $_.Path } | ForEach-Object { $_.Path }"],
    { timeout: 5000, windowsHide: true }, (err, out) => {
      if (err) { resolve([]); return; }
      const exes = String(out).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      resolve([...new Set(exes.map((e) => /_launcher\.exe$/i.test(e) ? path.dirname(e) : channelRoot(e)))]);
    });
  });
}

// opts: {configured: config grpc.passphrase ("" or "auto" = read from the game profile), gameDirs: [folders], log}
// get() resolves the passphrase to send ("" when none is known). With a passphrase written in the config, that
// is always used. In auto mode every call reads the profiles again (cheap), so a regenerated passphrase is
// picked up on the next retry; the running game's folder is looked up at most every 30 s.
function createPassphraseSource(opts) {
  const log = opts.log || (() => {});
  const fixed = opts.configured && opts.configured.trim().toLowerCase() !== "auto" ? cleanPassphrase(opts.configured) : null;
  const auto = !fixed;
  const dirs = [...(opts.gameDirs || []), ...DEFAULT_DIRS];
  const findRunning = opts.runningGameRoots || runningGameRoots;
  let running = [], runningAt = -Infinity, lastFile = null, lastPass = null;
  return {
    auto,
    async get() {
      if (fixed) return fixed;
      if (Date.now() - runningAt > 30000) { running = await findRunning(); runningAt = Date.now(); }
      const hit = findPassphrase([...new Set([...running, ...dirs])]);
      if (!hit) { if (lastFile !== "") log("No telemetry passphrase found in the game profile yet. Turn on Game Telemetry in the game (Options > Comms, FOIP, VR & Head Tracking)."); lastFile = ""; lastPass = null; return ""; }
      if (hit.file !== lastFile || hit.passphrase !== lastPass) log(`Telemetry passphrase read from ${hit.file}.`);
      lastFile = hit.file; lastPass = hit.passphrase;
      return hit.passphrase;
    }
  };
}

module.exports = { createPassphraseSource, findPassphrase, passphraseIn, profileFiles, cleanPassphrase, channelRoot, runningGameRoots, DEFAULT_DIRS };
