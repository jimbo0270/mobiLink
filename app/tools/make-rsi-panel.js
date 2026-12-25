// Draws the background of the RSI Ship page (matte black housing, slate screen, title bar with its corner tabs) as one
// picture, renderer/img/rsi-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by renderer/rsi.js;
// coordinates must match it.
//   npx electron tools/make-rsi-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const LI = "#cfc9ee", W = "#f7f6ff", PL = "#4b475c"; let s = "";
s+=`<defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34333f"/><stop offset=".12" stop-color="#1c1c23"/><stop offset=".6" stop-color="#111116"/><stop offset="1" stop-color="#1d1c24"/></linearGradient>
<linearGradient id="be" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#8f8aa8"/><stop offset=".25" stop-color="#4a485a"/><stop offset=".7" stop-color="#1d1c24"/><stop offset="1" stop-color="#3b3948"/></linearGradient>
<linearGradient id="sc" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#2b303d"/><stop offset=".5" stop-color="#20242f"/><stop offset="1" stop-color="#1a1d27"/></linearGradient>
<pattern id="lin" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M.5 0V3" stroke="#000" stroke-opacity=".13"/></pattern>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 .8  0 0 0 0 .8  0 0 0 0 1  1.2 0 0 0 -.56"/></filter>
<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
s+=`<rect x="25" y="5" width="750" height="745" fill="#0b0b0f"/>`;
const plate=(x,y,w,H,r)=>{s+=`<rect x="${x}" y="${y+3}" width="${w}" height="${H}" rx="${r}" fill="#000" filter="url(#sh)"/><rect x="${x}" y="${y}" width="${w}" height="${H}" rx="${r}" fill="url(#bz)"/><rect x="${x+.7}" y="${y+.7}" width="${w-1.4}" height="${H-1.4}" rx="${r-.7}" fill="none" stroke="url(#be)" stroke-width="1.4"/>`};
const well=(x,y,w,H,r,fl)=>{s+=`<rect x="${x-2.5}" y="${y-2.5}" width="${w+5}" height="${H+5}" rx="${r+2.5}" fill="#000"/><rect x="${x-2.5}" y="${y-2.5}" width="${w+5}" height="${H+5}" rx="${r+2.5}" fill="none" stroke="url(#be)" stroke-width="1" opacity=".55" transform="rotate(180 ${x+w/2} ${y+H/2})"/><rect x="${x}" y="${y}" width="${w}" height="${H}" rx="${r}" fill="${fl}"/>`};
plate(29,94,100,653,13);plate(671,94,100,582,13);plate(131,107,538,565,15);
well(144,120,512,539,8,"url(#sc)");
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".1"/><rect x="144" y="120" width="512" height="539" rx="8" fill="url(#lin)"/>`;
[[137.5,114],[137.5,665],[662.5,114],[662.5,665]].forEach(q=>s+=`<circle cx="${q[0]}" cy="${q[1]}" r="2.600" fill="#050507" stroke="#4a4858" stroke-width=".9"/>`);
// Divider under the ship, title bar
s+=`<path d="M152 392L160 386H640L648 392" fill="none" stroke="${LI}" stroke-opacity=".45" stroke-width="1.200"/>`;
s+=`<path d="M144 622H656V651a8 8 0 0 1 -8 8H152a8 8 0 0 1 -8 -8Z" fill="#2a2d3b"/>`;
const tab=(m)=>`<g${m?' transform="matrix(-1 0 0 1 800 0)"':""}><path d="M152 628H212L224 638V655H164L152 645Z" fill="${PL}"/><path d="M212 628L224 638V645M152 638V645L164 655" fill="none" stroke="${W}" stroke-width="1.700"/></g>`;
s+=tab(0)+tab(1)+`<path d="M598 636l6 5.500l-6 5.500M606 636l6 5.500l-6 5.500M614 636l6 5.500l-6 5.500" fill="none" stroke="${W}" stroke-width="2"/>`;
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "rsi-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "rsi-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
