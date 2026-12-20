// Records a demo video of mobiLink (about 5 minutes, 1920 x 1080): the MFD on the left, captions on the right.
// Runs the app on demo data in a hidden window and drives it with the demo keys, like tools/screenshot.js.
// Uses Electron's own video recorder, so nothing else needs installing.
//   npx electron tools/video.js "<output file without extension>"
// Writes <output>.mp4 (or .webm if this Electron can't record MP4).
"use strict";
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { loadConfig, rendererConfig } = require("../src/config");
const { createShipFinder, readOutline } = require("../src/outlines");

const ROOT = path.join(__dirname, "..");
const OUT = path.resolve(process.argv[process.argv.length - 1]);
const config = loadConfig(path.join(ROOT, "config.json"));
config.mock = true; config.startup = true; config.powerUp = true;

const ships = createShipFinder(JSON.parse(fs.readFileSync(path.resolve(ROOT, config.outlines.map), "utf8")).ships, config.outlines.overrides);
const ground = createShipFinder(JSON.parse(fs.readFileSync(path.resolve(ROOT, config.outlines.groundMap), "utf8")).ships, config.outlines.overrides);
ipcMain.handle("get-config", () => rendererConfig(config, { padDebug: false, version: require("../package.json").version }));
ipcMain.handle("get-ship", (_e, name, className, type) => {
  const lists = type === "ground" ? [[ground, true], [ships, false]] : [[ships, false], [ground, true]];
  for (const [find, g] of lists) {
    const h = find(name, className);
    if (h) return { ...h, ground: g, shape: h.outline ? readOutline(path.resolve(ROOT, g ? config.outlines.groundDir : config.outlines.dir), h.outline) : null };
  }
  return null;
});
ipcMain.on("command", () => {});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.disableHardwareAcceleration(); // steadier offscreen frames

app.whenReady().then(async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  // Recorder window (hidden, renders offscreen).
  const rec = new BrowserWindow({ width: 1920, height: 1080, show: false, frame: false, useContentSize: true,
    webPreferences: { offscreen: true, nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  await rec.loadFile(path.join(__dirname, "video-recorder.html"));
  // The MFD itself (hidden, renders offscreen at 30 frames a second); each frame goes to the recorder.
  const w = new BrowserWindow({ width: 800, height: 800, useContentSize: true, show: false, frame: false,
    webPreferences: { offscreen: true, preload: path.join(ROOT, "src", "preload.js"), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on("paint", (_e, _dirty, image) => { rec.webContents.send("frame", image.toJPEG(93)); });
  w.webContents.on("console-message", (e) => { if (/error/i.test(e.message)) console.log("[screen] " + e.message); });

  let file = null, ext = "mp4";
  const started = new Promise((r) => ipcMain.once("started", (_e, type) => { ext = /webm/.test(type) ? "webm" : "mp4"; file = fs.openSync(OUT + "." + ext, "w"); console.log("Recording as " + type); r(); }));
  ipcMain.on("chunk", (_e, data) => { if (file !== null) fs.writeSync(file, Buffer.from(data)); });
  const done = new Promise((r) => ipcMain.once("done", r));

  const key = (k) => { w.webContents.sendInputEvent({ type: "keyDown", keyCode: k }); w.webContents.sendInputEvent({ type: "char", keyCode: k }); w.webContents.sendInputEvent({ type: "keyUp", keyCode: k }); };
  const keys = async (k, n, gap) => { for (let i = 0; i < n; i++) { key(k); await wait(gap || 120); } };
  const say = (step, title, text) => { rec.webContents.send("caption", { step, title, text }); console.log("  " + step + ": " + title); };

  rec.webContents.send("start");
  await started;
  await w.loadFile(path.join(ROOT, "renderer", "index.html"));
  w.webContents.setZoomFactor(1);

  // ---- The tour ----
  // Jumps (ship, quantum state, point in the demo cycle) go through window.mfdDemo, so the video never flashes through
  // the steps in between (user 2026-12-20). Keys: Menu c, Gear 6; demo keys as in mfd.js.
  const demo = (js) => w.webContents.executeJavaScript("window.mfdDemo && mfdDemo." + js).catch(() => {});
  say("Start-up", "Power-up and start-up", "mobiLink boots like a real cockpit display: console start-up, then the start-up screen.");
  await wait(7800);
  say("Ship boot", "Every ship boots in its maker's colours", "Sitting in a ship plays a short boot screen with the manufacturer's own theme.");
  await wait(2600);
  await demo("time(12)");
  say("Ship page", "Hull and glass shields", "The ship's own silhouette fills with hull strength. Glass-like shield arcs surround it, one per side, with a glint that spreads from the middle. Three green wheels mean the landing gear is down.");
  await wait(8000);
  say("Ship page", "Boost and G-load", "The boost bar appears only while boost is in use: segments drain as you burn and glow while it is engaged. The G-meter shows the load you are pulling, with your peak.");
  await wait(13000);
  say("Ship page", "Altitude and air density", "Near a planet an altitude gauge appears, in feet, with the air density at the bottom. The bar turns yellow, amber, then red below 15,000, 10,000 and 5,000 ft above the ground.");
  await wait(7000);
  say("Buttons", "20 physical buttons, labelled on screen", "The labels light from the game's own state. Pressing a button sends the real game action: gear, VTOL, doors, quantum drive, master mode and more.");
  await wait(1500); key("6"); await wait(2200); key("7"); await wait(1500); key("b"); await wait(2000); key("6"); await wait(1500); key("7"); await wait(1500);
  say("Ship page", "Stick shaker", "Near a stall the game's stick shaker gently shakes the whole screen, more as it gets worse.");
  key("s"); await wait(3000); key("s"); await wait(3000); key("s"); await wait(800);
  say("Ship page", "Being refuelled", "When another ship refuels you, the fuel box shows the fill rate and the time until full.");
  key("u"); await wait(7000); key("u"); await wait(600);
  say("Quantum", "Quantum travel", "While the quantum drive runs, streaks rush past the ship. Shield arcs step aside.");
  await demo('qt("traveling")'); await wait(7000); await demo('qt("off")');
  say("Menu", "Navigation page", "Quantum destination, distance and time to arrival, heading, altitude, and where you are: system, planet, place, jurisdiction and armistice zone. The tag by the title shows which page you are on.");
  key("c"); await wait(7500);
  say("Menu", "Weapons page", "Fire group, each weapon's ready state with readable names, countermeasures, and targeting settings.");
  key("c"); await wait(6000);
  say("Menu", "Systems page", "All nine power switches, the ten warning lights as a caution panel, and the pilot's vitals.");
  key("c"); await wait(6000);
  say("Menu", "Contract page", "The tracked contract: title, who issued it, the current objective, progress, time left, and your wallet.");
  key("c"); await wait(6500);
  key("c"); await wait(800);

  say("Operator modes", "Mining", "Switching the seat to mining opens an industrial mining page by itself, with its own buttons: laser mode, mining modules, laser power, jettison.");
  key("o"); await wait(8000);
  say("Operator modes", "Salvage", "Salvage mode: head focus, fracture and disintegrate, beam spacing and modifiers on the buttons.");
  key("o"); await wait(7000);
  say("Operator modes", "Refuel", "Refuel mode: both tanks large, with fill or drain rate and time until full or empty, and station keeping.");
  key("o"); await wait(7000);
  say("Operator modes", "Scanning", "Scanning mode: sensor state, threats and countermeasures, with scan, ping, focus and night vision on the buttons.");
  key("o"); await wait(7000);
  say("Operator modes", "Turret", "In a turret seat: the guns and their state, the ship's hull and shields, gimbals and lead/lag on the buttons.");
  key("o"); await wait(7000);
  key("o"); await wait(1500);

  say("CrimeStat", "CrimeStat and crew role", "Your CrimeStat sits in the corner of every page: green and clear, then yellow, amber and red as it rises, with a ring at 5. Your crew role shows under the clock.");
  await wait(1500); for (let i = 0; i < 5; i++) { key("l"); await wait(1500); } await wait(1000); key("l"); await wait(800);
  say("Diagnostics", "Diagnostics", "One button opens a diagnostics page: your frame rate, ping and packet loss, server performance and video memory, with a plain verdict on what is holding things back.");
  key("g"); await wait(8000); key("g"); await wait(800);

  say("Silhouettes", "A silhouette for every ship", "Over 120 hand-made outlines. Each manufacturer gets its own colour theme and boot screen.");
  for (let i = 0; i < 9; i++) { key("m"); await wait(i === 2 ? 4300 : 3700); }
  say("Ground vehicles", "Ground vehicles get their own page", "A car-style speedometer, heading strip, hull and fuel, on the vehicle's side view.");
  await demo('ship("Cyclone AA")'); await wait(8000);
  await demo('ship("Zeus Mk II CL")'); await wait(2600);

  say("Warnings", "Hit", "Taking damage flashes the screen edge red.");
  await wait(600); key("h"); await wait(1800);
  say("Warnings", "Major hit", "A heavy hit flashes three times.");
  key("H"); await wait(2600);
  say("Warnings", "Missile inbound", "An incoming missile pulses amber bands in from the edges for as long as it lasts, faster when it's close.");
  key("k"); await wait(3500); key("k"); await wait(3500); key("k"); await wait(600);
  say("Warnings", "Warnings stack", "Several warnings at once stack their labels so each stays readable.");
  key("k"); await wait(1200); key("h"); await wait(3000); key("k"); await wait(200); key("k"); await wait(1000);

  say("On foot", "On foot: personal status", "Leaving the seat switches to your vitals: health, heart rate, oxygen, body temperature, hydration and nutrition, and the environment around you.");
  key("f"); await wait(9000);
  say("On foot", "Radiation", "In a radiation area a hazard card appears, the figure flickers, and the screen edge glows magenta. Severe radiation pulses faster and deeper.");
  key("j"); await wait(4500); key("j"); await wait(4500); key("j"); await wait(800);
  say("On foot", "Intoxication", "Drink or drugs blur the screen, more with each level. An overdose is hard to read and warns you to get medical help.");
  key("i"); await wait(3000); key("i"); await wait(3000); key("i"); await wait(4500); key("i"); await wait(1500);
  say("EVA", "EVA: suit status", "Out in space the page switches to the suit view, led by blood oxygen.");
  key("f"); await wait(7500);
  say("Death", "When the worst happens", "Death plays its own sequence: fatal event, flat-line, and your Echo transferred to the Ibrahim Sphere. It clears when you respawn.");
  key("d"); await wait(14500);
  key("d"); await wait(800);
  say("mobiLink", "Back in the seat", "Sitting back in a ship boots it again, ready to fly.");
  key("f"); await wait(5500);
  say("mobiLink", "mobiLink 1.0", "Free, Windows, for the Moza AMPCD and Star Citizen 5.0. Coming in 1.1: hover vehicles.");
  await wait(5000);

  rec.webContents.send("stop");
  await done;
  fs.closeSync(file);
  if (ext === "mp4") {
    // The recorder writes a streaming-style MP4 with no total length; rebuild its index so players can seek.
    const r = require("child_process").spawnSync("python", [path.join(__dirname, "defrag-mp4.py"), OUT + ".mp4", OUT + ".tmp.mp4"], { stdio: "inherit" });
    if (r.status === 0) fs.renameSync(OUT + ".tmp.mp4", OUT + ".mp4");
    else console.log("Could not rebuild the MP4 index (needs Python); the video plays but may not seek.");
  }
  console.log("Video written: " + OUT + "." + ext);
  app.quit();
});
