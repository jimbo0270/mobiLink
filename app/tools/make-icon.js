// Draws the mobiLink app icon (the link mark on a dark rounded tile) as build/icon.png, 512 x 512, for the installer.
//   npx electron tools/make-icon.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs");
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' +
  '<rect x="16" y="16" width="480" height="480" rx="96" fill="#0b1118" stroke="#1d3a4a" stroke-width="8"/>' +
  '<g transform="translate(76 96) scale(3.6)"><g fill="none" stroke-width="9" stroke-dasharray="77.83 17" stroke-dashoffset="-22.5">' +
  '<path stroke="#d6e8f2" d="M20 24h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/>' +
  '<path stroke="#5fb8dc" d="M54 0h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/></g></g></svg>';
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  await w.loadURL("data:text/html,<body style='margin:0;background:transparent'>" + encodeURIComponent(SVG) + "</body>");
  await new Promise((r) => setTimeout(r, 400));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const out = path.join(__dirname, "..", "build", "icon.png");
  fs.writeFileSync(out, img.resize({ width: 512, height: 512 }).toPNG());
  console.log("wrote " + out); app.quit();
});
