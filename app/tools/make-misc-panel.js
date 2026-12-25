// Draws the background of the MISC Ship page (near-black navy housing, silver line, warm dark screen, the two thin dividers) as
// one picture, renderer/img/misc-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by
// renderer/misc.js; coordinates must match it.
//   npx electron tools/make-misc-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const DM = "#9b8c68"; let s = "";
const RR=(x,y,w,H,r,fl,st,sw)=>`<rect x="${x}" y="${y}" width="${w}" height="${H}" rx="${r}" fill="${fl||"none"}"${st?` stroke="${st}" stroke-width="${sw||1.4}"`:""}/>`;
s+=`<defs><linearGradient id="hs" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#20232d"/><stop offset=".3" stop-color="#13151d"/><stop offset="1" stop-color="#0a0b11"/></linearGradient>
<linearGradient id="sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6cfcf"/><stop offset=".3" stop-color="#9aa3c6"/><stop offset=".7" stop-color="#7f8bb8"/><stop offset="1" stop-color="#b9c2e4"/></linearGradient>
<radialGradient id="sc" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#1f1c13"/><stop offset=".6" stop-color="#15130d"/><stop offset="1" stop-color="#0d0c09"/></radialGradient>
<pattern id="pf" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".8" fill="#000"/><circle cx="4.5" cy="4.5" r=".8" fill="#000"/></pattern>
<linearGradient id="pfm" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="pm"><rect width="800" height="800" fill="url(#pfm)"/></mask>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 .8  0 0 0 0 .85  0 0 0 0 1  1.1 0 0 0 -.55"/></filter></defs>`;
// ---- Housing: near-black navy, one silver line round the screen ----
s+=RR(25,5,750,745,0,"url(#hs)")+`<rect x="25" y="5" width="750" height="745" fill="url(#pf)" mask="url(#pm)" opacity=".55"/>`;
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".09"/>`;
s+=RR(135,109,530,562,26,"#07080c","#000",5)+RR(136.5,110.500,527,559,25,"none","url(#sl)",2)+RR(146,120,508,540,17,"url(#sc)","#000",2);
// ---- Dividers, and the "next page" arrow by the title ----
s+=`<path d="M162 402H638M162 620H638" stroke="${DM}" stroke-opacity=".35"/><path d="M631 634l6 6.500l-6 6.500" fill="none" stroke="${DM}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "misc-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "misc-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
