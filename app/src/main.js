// Electron main process: reads the settings, picks the AMPCD screen, opens the MFD window,
// and passes commands and (later) gRPC telemetry between the game and the screen.
//
// Start-up options (add after "npm start --", or use the npm scripts):
//   --windowed   open an 800 x 800 window on the main screen instead of full-screen on the AMPCD
//   --mock       simulated data for this run, whatever "mock" says in config.json (demo keys work, e.g. d = death screen)
//   --pad        show which Gamepad API index each pressed button reports (to check the button numbers)
"use strict";
const { app, BrowserWindow, Menu, screen, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { loadConfig, rendererConfig } = require("./config");
const { pickDisplay, describeDisplay } = require("./display");
const { createShipFinder, readOutline } = require("./outlines");
const { createTelemetry } = require("./telemetry");
const { createPassphraseSource } = require("./passphrase");
const { adapt } = require("./adapter");
const { createSeatVehicles } = require("./seat");
const { createLifeTracker } = require("./life");

const ROOT = path.join(__dirname, "..");
const CONFIG_FILE = path.join(ROOT, "config.json");
const WINDOWED = process.argv.includes("--windowed");
const PAD_DEBUG = process.argv.includes("--pad");

let config = null;
let win = null;
let findShip = () => null;
let findGround = () => null;
let telemetry = null;

// ---- Ship outlines (data/outlines.json is made from the spreadsheet by tools/build-outline-map.js) ----
function loadOutlines() {
  const file = path.resolve(ROOT, config.outlines.map);
  try {
    const map = JSON.parse(fs.readFileSync(file, "utf8"));
    findShip = createShipFinder(map.ships, config.outlines.overrides);
    console.log(`Ship list: ${map.ships.length} variants.`);
  } catch (e) {
    console.warn(`Could not read the ship list ${file}: ${e.message}. Every ship will use the plain outline. Run "npm run ships" to make it.`);
  }
  // Ground vehicles: a hand-made list (data/ground-vehicles.json) and side-view outlines in their own folder.
  const gfile = path.resolve(ROOT, config.outlines.groundMap);
  try {
    const map = JSON.parse(fs.readFileSync(gfile, "utf8"));
    findGround = createShipFinder(map.ships, config.outlines.overrides);
    console.log(`Ground vehicle list: ${map.ships.length} variants.`);
  } catch (e) {
    console.warn(`Could not read the ground vehicle list ${gfile}: ${e.message}. Ground vehicles will use the plain outline.`);
  }
}

// ---- Remembered display (kept in Electron's user data folder, not in config.json) ----
function stateFile() { return path.join(app.getPath("userData"), "window-state.json"); }
function readState() { try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return {}; } }
function writeState(s) { try { fs.writeFileSync(stateFile(), JSON.stringify(s, null, 2)); } catch (e) { console.warn("Could not save the display choice:", e.message); } }

function createWindow() {
  const displays = screen.getAllDisplays();
  console.log("Displays found:");
  displays.forEach((d) => console.log("  " + describeDisplay(d)));

  let pick;
  if (WINDOWED) pick = { display: screen.getPrimaryDisplay(), reason: "windowed" };
  else {
    pick = pickDisplay(displays, config.display, readState().displayId);
    if (!pick.display) {
      console.warn(`No ${config.display.width} x ${config.display.height} display found. Opening a window on the main screen instead.`);
      console.warn('If the AMPCD is connected, put its id from the list above into "display.id" in config.json.');
      pick = { display: screen.getPrimaryDisplay(), reason: "fallback" };
    }
  }
  const d = pick.display;
  const full = pick.reason === "config" || pick.reason === "remembered" || pick.reason === "size";
  console.log(`Using display ${d.id} (${pick.reason}).`);
  if (full) {
    writeState({ displayId: d.id });
    if (d.scaleFactor !== 1) console.warn(`Note: Windows display scaling on this screen is ${Math.round(d.scaleFactor * 100)}%. The app corrects for it, but 100% (Settings > System > Display) gives the sharpest result.`);
  }

  // Windowed: 800 x 800 real pixels, centred on the chosen screen.
  const s = d.scaleFactor || 1;
  const w = Math.round(config.display.width / s), h = Math.round(config.display.height / s);
  const bounds = full ? d.bounds : { x: d.bounds.x + Math.round((d.bounds.width - w) / 2), y: d.bounds.y + Math.round((d.bounds.height - h) / 2), width: w, height: h };

  win = new BrowserWindow({
    ...bounds,
    useContentSize: true,
    frame: false,
    resizable: false,
    backgroundColor: "#000000",
    alwaysOnTop: config.window.alwaysOnTop,
    autoHideMenuBar: true,
    title: "Star Citizen MFD",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // keep reading buttons and drawing while another window (the game) has focus
      zoomFactor: 1 / s
    }
  });
  // The page is laid out in real pixels, whatever the screen's Windows scaling. Electron remembers a page's zoom
  // between runs (a windowed run on a 175% screen saves 57%), so set it again on every load.
  win.webContents.on("did-finish-load", () => win.webContents.setZoomFactor(1 / s));
  if (full) win.setFullScreen(true);

  allowAmpcdHid(win.webContents.session);

  // Show the screen's console messages in this terminal.
  win.webContents.on("console-message", (e) => console.log("[screen] " + e.message));
  win.loadFile(path.join(ROOT, "renderer", "index.html"));
  win.on("closed", () => { win = null; });
}

// ---- AMPCD read directly (WebHID), past the Gamepad API's 4-controller limit (2026-12-21) ----
// Only the device whose name contains pad.device ("AMPCD") is allowed; the screen gets no other HID device.
function isAmpcd(dev) {
  const want = String(config.pad.device || "").toLowerCase();
  return !!dev && (!want || String(dev.name || dev.productName || "").toLowerCase().includes(want));
}
function allowAmpcdHid(ses) {
  // Electron allows every permission check by default; keep that (it includes "hid"). Which HID device may be
  // opened is decided by the two handlers below.
  ses.setPermissionCheckHandler(() => true);
  ses.setDevicePermissionHandler((d) => d.deviceType === "hid" && isAmpcd(d.device));
  ses.on("select-hid-device", (event, details, callback) => {
    event.preventDefault();
    const dev = details.deviceList.find(isAmpcd);
    if (!dev) console.warn(`[pad] No HID device named like "${config.pad.device}" found. Devices seen: ${details.deviceList.map((d) => d.name).join(", ") || "none"}`);
    callback(dev ? dev.deviceId : "");
  });
}
ipcMain.on("hid-request", (e) => {
  e.sender.executeJavaScript("window.mfdHidRequest && window.mfdHidRequest()", true).catch((err) => console.warn("[pad] WebHID request failed:", err.message));
});

// ---- Messages from the screen ----
ipcMain.handle("get-config", () => rendererConfig(config, { padDebug: PAD_DEBUG, version: app.getVersion() }));
// type: the game's vehicle type ("ground", "spaceship" ...). Ground vehicles are looked up in the ground list first,
// other types in the ship list first; each falls back to the other list (the type may be missing).
ipcMain.handle("get-ship", (_e, name, className, type) => {
  const lists = [[findShip, false], [findGround, true]];
  if (type === "ground") lists.reverse();
  let hit = null;
  for (const [find, ground] of lists) { const h = find(name, className); if (h) { hit = { ...h, ground }; break; } }
  if (!hit) {
    if (name || className) console.log(`No outline for ship name "${name}" (class "${className}"). Add it to "outlines.overrides" in config.json.`);
    return null;
  }
  if (!hit.outline) return { ...hit, shape: null }; // in the list, but no outline drawn yet
  const dir = hit.ground ? config.outlines.groundDir : config.outlines.dir;
  const shape = readOutline(path.resolve(ROOT, dir), hit.outline);
  if (!shape) console.warn(`Vehicle "${hit.variant}" should use outline "${hit.outline}", but that file is missing from ${dir}. Run "npm run outlines".`);
  return { ...hit, shape };
});
// ---- Button commands -> TriggerGameAction ----
// config.actions maps a command to a game action: "gear": "v_toggle_landing_system", or { "action": "...", "holdMs": 500 }.
// "game" means the button is bound in the game's own keybindings (the game reads the AMPCD as a controller):
// the MFD sends nothing and shows no message.
const STATUS_TEXT = {
  unknown_action: "unknown action", map_inactive: "not available now", rate_limited: "too fast, wait",
  failed: "failed", hold_not_allowed: "hold not allowed", filtered: "blocked by the game", unspecified: "no answer"
};
let busyUntil = 0;
ipcMain.on("command", (_e, cmd) => {
  if (typeof cmd !== "string" || !/^[a-z0-9_]{1,64}$/i.test(cmd)) return;
  const a = config.actions[cmd];
  if (a === "game") return;
  const action = typeof a === "string" ? a : a && a.action;
  const holdMs = a && typeof a === "object" ? a.holdMs : undefined;
  if (!telemetry) { console.log(`Command "${cmd}"` + (action ? ` -> game action "${action}" (mock mode: not sent)` : " (no game action set yet)")); return; }
  if (!action) { console.log(`Command "${cmd}": no game action set in config.json "actions".`); notice(`${cmd}: no action set`, true); return; }
  if (Date.now() < busyUntil) { notice("Too fast, wait", true); return; } // the game asked us to slow down
  telemetry.triggerAction(action, holdMs).then((r) => {
    if (r.status === "ok") { console.log(`Command "${cmd}" -> "${action}": ok`); return; }
    if (r.status === "rate_limited") busyUntil = Date.now() + 1000;
    console.log(`Command "${cmd}" -> "${action}": ${r.status}${r.message ? ` (${r.message})` : ""}`);
    notice(`${cmd}: ${STATUS_TEXT[r.status] || r.status}`, true);
  }, (e) => {
    console.log(`Command "${cmd}" -> "${action}": ${e.unsupported ? "this game version can't trigger actions" : e.details || e.message}`);
    notice(e.unsupported ? "Game can't trigger actions" : telemetry.isConnected() ? `${cmd}: failed` : "No link to game", true);
  });
});

// ---- Messages to the screen ----
function toScreen(channel, data) { if (win && !win.isDestroyed()) win.webContents.send(channel, data); }
function pushTelemetry(partial) { toScreen("telemetry", partial); }
function notice(text, warn) { toScreen("notice", { text, warn: !!warn }); }

// ---- Live telemetry (config "mock": false) ----
const PASS_HINT = {
  passphrase: { auto: "The game refused the passphrase from its profile. If you just regenerated it, it is read again on the next try.",
    fixed: 'Copy it from the game (Options > Comms, FOIP, VR & Head Tracking) into "grpc.passphrase" in config.json, or set it to "auto".' },
  nopass: { auto: 'No passphrase found in the game profile. Turn on Game Telemetry in the game, or add your game folder to "grpc.gameDirs" in config.json.',
    fixed: 'Set "grpc.passphrase" in config.json to "auto", or copy the passphrase from the game.' },
  locked: { auto: "The game is refusing every try for a moment after several wrong passphrases. Retrying.",
    fixed: "The game is refusing every try for a moment after several wrong passphrases. Retrying." }
};
let lastDead = null;
function startTelemetry() {
  const lifeStep = createLifeTracker({ log: (t) => console.log(t) });
  const pass = createPassphraseSource({ configured: config.grpc.passphrase, gameDirs: config.grpc.gameDirs, log: (t) => console.log(t) });
  const seatStep = createSeatVehicles({ findGround: (c) => findGround(c), delayMs: 4000, log: (t) => console.log(t) });
  try {
    telemetry = createTelemetry({
      address: config.grpc.address,
      tls: config.grpc.tls,
      passphrase: pass.get,
      protoFile: path.resolve(ROOT, config.protoFile),
      log: (t) => console.log(t),
      onStatus: (s) => {
        console.log(`Telemetry: ${s.message}`);
        toScreen("link", s);
        // Passphrase problems get a toast and a hint in the terminal; "Game not reachable" only shows in the footer.
        const hint = PASS_HINT[s.reason];
        if (hint) { notice(s.message, true); console.log(`  ${pass.auto ? hint.auto : hint.fixed}`); }
      },
      onData: (resp) => {
        const partial = adapt(resp);
        seatStep(partial); // ground vehicles known only by their seat (src/seat.js)
        if (partial.dead === true && lastDead !== true) console.log("Player dead: death screen on.");
        lifeStep(partial, resp); // respawn from health when no respawn event comes (src/life.js)
        if (partial.dead !== undefined) lastDead = partial.dead;
        if (Object.keys(partial).length) pushTelemetry(partial);
      }
    });
  } catch (e) {
    console.error(`Telemetry could not start: ${e.message}`);
    telemetry = null;
  }
}
module.exports = { pushTelemetry };

// ---- Start ----
if (!app.requestSingleInstanceLock()) {
  console.log("The MFD is already running.");
  app.quit();
} else {
  app.whenReady().then(() => {
    try { config = loadConfig(CONFIG_FILE); if (process.argv.includes("--mock")) config.mock = true; }
    catch (e) {
      console.error(e.message);
      dialog.showErrorBox("Star Citizen MFD: settings problem", e.message);
      app.quit();
      return;
    }
    console.log(config.mock ? "Mock mode: showing simulated data." : `Live mode: connecting to the game at ${config.grpc.address}. Simulated data shows until it connects.`);
    Menu.setApplicationMenu(null); // no menu, so no Ctrl+plus / Ctrl+minus zoom keys either
    loadOutlines();
    createWindow();
    if (!config.mock) startTelemetry();
  });
  app.on("before-quit", () => { if (telemetry) telemetry.close(); });
  app.on("second-instance", () => { if (win) win.show(); });
  app.on("window-all-closed", () => app.quit());
}
