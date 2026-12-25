// Draws the picture behind the Esperia Ship page: renderer/img/esperia-panel.png, 750 x 745 (the safe area): dark grey glass,
// shafts of red light, swept steel beams, the steel spine that holds hull and mode, and the title bar. The readings on top are
// drawn live by renderer/esperia.js; coordinates must match it.
//   npx electron tools/make-esperia-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
app.commandLine.appendSwitch("force-color-profile", "srgb"); // the picture must not take on this monitor's colours
const CR = "#ff4f45", RD = "#f0372f"; let s = "";
const mir=fn=>[1,-1].forEach(m=>fn(v=>m>0?v:800-v,m));
s+=`<defs><radialGradient id="bg" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#26171a"/><stop offset=".5" stop-color="#141215"/><stop offset="1" stop-color="#0a090b"/></radialGradient>
<linearGradient id="stl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a1a1a"/><stop offset=".16" stop-color="#302b30"/><stop offset=".5" stop-color="#454249"/><stop offset=".84" stop-color="#302b30"/><stop offset="1" stop-color="#5a1a1a"/></linearGradient>
<linearGradient id="hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1012"/><stop offset="1" stop-color="#5a1716"/></linearGradient>
<linearGradient id="ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f0121a" stop-opacity=".6"/><stop offset="1" stop-color="#a01012" stop-opacity="0"/></linearGradient>
<linearGradient id="wing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35323a"/><stop offset=".45" stop-color="#1b181d"/><stop offset="1" stop-color="#0d0a0d"/></linearGradient>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="6"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.300 0 0 0 -.55"/></filter>
<filter id="g4" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="4"/></filter><filter id="g14" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="14"/></filter><filter id="g1" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="1.200"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="#08060a"/><rect x="108" y="5" width="584" height="745" fill="url(#bg)"/>`;
// ---- Shafts of red light, fanning out from the foot ----
mir(X=>{s+=`<g filter="url(#g1)" opacity=".5"><path d="M${X(300)} 750L${X(196)} 440H${X(210)}L${X(322)} 750Z" fill="url(#ray)"/><path d="M${X(250)} 750L${X(128)} 470H${X(152)}L${X(284)} 750Z" fill="url(#ray)"/><path d="M${X(210)} 750L${X(112)} 548H${X(118)}L${X(220)} 750Z" fill="url(#ray)"/></g>`});
// ---- Swept steel beams under the upper holograms, lit along the edge ----
mir(X=>{const d=`M${X(108)} 452L${X(262)} 424L${X(330)} 428V446L${X(262)} 444L${X(108)} 474Z`;s+=`<path d="${d}" fill="url(#wing)" stroke="#050305"/><path d="M${X(112)} 458.500L${X(262)} 431L${X(330)} 434" fill="none" stroke="#ff5030" stroke-width="4" opacity=".6" filter="url(#g4)"/><path d="M${X(112)} 458.500L${X(262)} 431L${X(330)} 434" fill="none" stroke="#ff4a30" stroke-width="1.600"/>`});
// ---- The steel spine ----
s+=`<path d="M352 112H448L470 420H330Z" fill="url(#hood)" opacity=".42"/><path d="M372 112H380L374 420H362ZM428 112H420L426 420H438ZM397 112H403V420H397Z" fill="#0d0507" opacity=".75"/><ellipse cx="400" cy="262" rx="150" ry="150" fill="#12060a" opacity=".5" filter="url(#g14)"/>`;
s+=`<path d="M318 418H482L496 436V530L470 576L440 626H360L330 576L304 530V436Z" fill="#0a0507" opacity=".6" filter="url(#g4)"/><path d="M318 418H482L496 436V530L470 576L440 626H360L330 576L304 530V436Z" fill="url(#stl)" stroke="#1a0a0c" stroke-width="1.500"/><path d="M319 420H481" stroke="#ff6a5a" stroke-width="1.500" opacity=".6"/><path d="M306 530L332 574L361 623M494 530L468 574L439 623" fill="none" stroke="#ff6a48" stroke-width="1.500" opacity=".7"/>`;
[[314,444],[486,444],[314,520],[486,520],[338,574],[462,574],[366,614],[434,614]].forEach(([x,y])=>{s+=`<circle cx="${x}" cy="${y}" r="2.600" fill="#1a1216" stroke="#8a7a80" stroke-width=".6"/>`});
s+=`<path d="M326 436H474V500L464 512H336L326 500Z" fill="#12070a" stroke="#2c1a1e" stroke-width="2"/><path d="M348 522H452V560L443 570H357L348 560Z" fill="#12070a" stroke="#2c1a1e" stroke-width="2"/>`;
for(let i=0;i<6;i++)s+=`<rect x="${372+i*10}" y="580" width="6" height="22" fill="#2a1418"/>`;
// ---- Button columns ----
mir(X=>{s+=`<path d="M${X(25)} 5H${X(108)}V640L${X(96)} 664V750H${X(25)}Z" fill="#0b080b"/><path d="M${X(108)} 52V640L${X(96)} 664V750" fill="none" stroke="#ff3a20" stroke-width="4" opacity=".5" filter="url(#g4)"/><path d="M${X(108)} 52V640L${X(96)} 664V750" fill="none" stroke="#f0201c" stroke-width="1.500"/>`});
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".35"/>`;
// ---- Lines beside speed and fuel, title bar between two boxes ----
s+=`<g transform="translate(0 23.9) skewY(-7)"><path d="M122 122V206" stroke="${RD}" stroke-width="2"/></g><g transform="translate(0 -74.3) skewY(7)"><path d="M678 122V410" stroke="${RD}" stroke-width="2" opacity=".8"/></g>`;
s+=`<path d="M206 640H594V664H206Z" fill="#2b262b"/><path d="M206 640H594" stroke="#8d3a38"/><rect x="130" y="640" width="68" height="24" rx="3" fill="#0d0709" stroke="#d8201f" stroke-width="1.4"/><rect x="602" y="640" width="68" height="24" rx="3" fill="#0d0709" stroke="#d8201f" stroke-width="1.4"/><path d="M632 645.5l7 6.5l-7 6.5" fill="none" stroke="${CR}" stroke-width="2"/>`;

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "esperia-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const win = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await win.loadFile(tmp); win.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1000));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "esperia-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp); console.log("wrote " + out); app.quit();
});
