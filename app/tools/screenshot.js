// Takes 800 x 800 screenshots of the MFD pages with demo data, without the game and without opening a visible window.
// Runs beside a running MFD (it doesn't use the single-instance lock or the AMPCD).
//   npx electron tools/screenshot.js <output folder>
// Writes ship.png, ground.png, foot.png, radiation.png, radiation-major.png and eva.png (and qt.png: the Ship page in quantum travel; nav.png and nav-qt.png: the Navigation page; weapons.png, systems.png, contract.png, mining.png; crime-1.png to crime-5.png: the CrimeStat badge on the EVA page), and the death screen:
// death-fatal.png (1.8 s in), death-transfer.png (6.5 s, Echo transfer running) and death.png (12.5 s, finished).
"use strict";
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { loadConfig, rendererConfig } = require("../src/config");
const { createShipFinder, readOutline } = require("../src/outlines");

const ROOT = path.join(__dirname, "..");
const OUT = path.resolve(process.argv[process.argv.length - 1]);
const config = loadConfig(path.join(ROOT, "config.json"));
config.mock = true; config.startup = false; config.powerUp = false;

const ships = createShipFinder(JSON.parse(fs.readFileSync(path.resolve(ROOT, config.outlines.map), "utf8")).ships, config.outlines.overrides);
const ground = createShipFinder(JSON.parse(fs.readFileSync(path.resolve(ROOT, config.outlines.groundMap), "utf8")).ships, config.outlines.overrides);
ipcMain.handle("get-config", () => rendererConfig(config, { padDebug: false, version: app.getVersion() }));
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
app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const w = new BrowserWindow({ width: 800, height: 800, useContentSize: true, show: false, frame: false,
    webPreferences: { preload: path.join(ROOT, "src", "preload.js"), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.webContents.on("console-message", (e) => console.log("[screen] " + e.message));
  await w.loadFile(path.join(ROOT, "renderer", "index.html"));
  w.webContents.setZoomFactor(1);
  const key = (k) => { w.webContents.sendInputEvent({ type: "keyDown", keyCode: k }); w.webContents.sendInputEvent({ type: "char", keyCode: k }); w.webContents.sendInputEvent({ type: "keyUp", keyCode: k }); };
  const shot = async (name) => { fs.writeFileSync(path.join(OUT, name + ".png"), (await w.webContents.capturePage()).toPNG()); console.log("wrote " + name + ".png"); };
  await wait(5000); await shot("ship");
  key("c"); await wait(1200); await shot("nav"); // Menu: Navigation page
  for (let i = 0; i < 4; i++) { key("q"); await wait(150); } await wait(1200); await shot("nav-qt");
  key("c"); await wait(1200); await shot("weapons");
  key("c"); await wait(1200); await shot("systems");
  key("c"); await wait(1200); await shot("contract");
  key("c"); await wait(800); await shot("qt"); // back to the Ship page
  key("q"); await wait(200);
  key("o"); await wait(1500); await shot("mining"); key("o"); await wait(800); // Mining operator mode on and off
  key("n"); await wait(3000); await shot("ground");
  key("f"); await wait(4500); await shot("foot");
  await wait(1500); key("j"); await wait(900); await shot("radiation"); key("j"); await wait(500); await shot("radiation-major"); key("j"); await wait(300);
  key("f"); await wait(4500); await shot("eva");
  // CrimeStat badge, levels 1 to 5 (key l steps it; 0 is in every shot above). Back to 0 afterwards.
  for (let i = 1; i <= 5; i++) { key("l"); await wait(1200); await shot("crime-" + i); } key("l"); await wait(300);
  // Death screen (key d): during the Echo transfer and after it
  key("d"); await wait(3300); await shot("death-fatal"); await wait(3200); await shot("death-transfer"); await wait(8000); await shot("death");
  key("d"); await wait(700);
  app.quit();
});
