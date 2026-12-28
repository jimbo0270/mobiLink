// Draws the background of the Consolidated Outland Ship page (dark dash, lit seams, line-drawn panels, empty fuel capsules,
// G-load track, title tab) as one picture, renderer/img/outland-panel.png, 750 x 745 (the safe area). The readings on top are
// drawn live by renderer/outland.js; coordinates must match it.
//   npx electron tools/make-outland-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
// "land" instead of "jump": the same for the landing screen, with the panels named for it (outland-panel-land.png).
// "jump" after the script's name draws the panel for quantum travel instead (<maker>-panel-jump.png): the same without the empty gauges.
const LAND = process.argv.includes("land"), JUMP = LAND || process.argv.includes("jump");
const LM = "#dcf352", WH = "#e9eef0", OR = "#ffae3b", R = "#ff5147", SG = "#a9b4b6", TR = "#2b3234", YE = "#ffe45c", SC = "#0a0e0e"; let s = "";
const FONT = "data:font/ttf;base64," + fs.readFileSync(path.join(__dirname, "..", "renderer", "fonts", "Michroma-Regular.ttf")).toString("base64");
const f=v=>+v.toFixed(1);
const T=(x,y,t,z,c,o={})=>`<text x="${x}" y="${y}" font-size="${z}" fill="${c}" text-anchor="${o.a||"start"}"${o.w?` stroke="${c}" stroke-width="${o.w}"`:""}${o.ls?` letter-spacing="${o.ls}"`:""}>${t}</text>`;
s+=`<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2d2d"/><stop offset=".12" stop-color="#1b1e1e"/><stop offset="1" stop-color="#0e1010"/></linearGradient>
<linearGradient id="sl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1f2323"/><stop offset="1" stop-color="#141717"/></linearGradient>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1 0 0 0 -.5"/></filter>
<filter id="gw" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="4.500"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="url(#bg)"/>`;
// ---- Dash: dark moulded slabs with one lit seam along the lower edge ----
const slab=d=>{s+=`<path d="${d}" fill="#000" opacity=".6" transform="translate(0 4)" filter="url(#gw)"/><path d="${d}" fill="url(#sl)" stroke="#4a5050" stroke-width="1.200"/>`};
slab("M25 82H92L106 100V672L92 690V750H25Z");slab("M775 82H708L694 100V662L708 676H775Z");slab("M112 100H688V606L640 654H160L112 606Z");
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".13"/>`;
const seam=d=>{s+=`<path d="${d}" fill="none" stroke="${YE}" stroke-width="6" opacity=".5" filter="url(#gw)"/><path d="${d}" fill="none" stroke="${YE}" stroke-width="2.200"/>`};
seam("M112 606L160 654H640L688 606");seam("M106 560V672L92 690V736");seam("M694 560V662L708 676H764");
// A line-drawn panel whose name sits in its own outline
const panel=(d,t,x,y,w)=>{s+=`<path d="${d}" fill="${SC}" stroke="${LM}" stroke-width="1.500"/>`;if(t)s+=`<rect x="${x-6}" y="${y-7}" width="${w}" height="14" fill="#12160f"/>`+T(x,y+4.500,t,12,WH,{w:.4})};
// ---- One wide screen ----
panel("M120 112H536V502H120Z");panel("M552 112H680V488L666 502H552Z",LAND?"GEAR":"FUEL",570,112,56);
[[120,112,1,1],[536,112,-1,1],[120,502,1,-1],[536,502,-1,-1]].forEach(([x,y,a,b])=>s+=`<path d="M${x} ${y+18*b}V${y}H${x+18*a}" fill="none" stroke="${LM}" stroke-width="4"/>`);
// ---- Empty fuel capsules ----
if(!JUMP)[["HYDRO",565],["QTM",623]].forEach(([n,x])=>{for(let i=0;i<10;i++)s+=`<rect x="${x}" y="${448-i*31}" width="44" height="20" rx="10" fill="#101616" stroke="#5a6669" stroke-width="1.100"/>`;s+=T(x+22,488,n,10.500,WH,{a:"middle"})});
// ---- G-load track with its zones ----
if(!JUMP)s+=`<path d="M136 438H520" stroke="${LM}" stroke-opacity=".5"/>`+T(136,461,"G-LOAD",11.500,SG)+`<rect x="136" y="471" width="184" height="9" rx="4.500" fill="${TR}"/><rect x="197.300" y="483" width="48" height="2.500" fill="${OR}"/><rect x="246.400" y="483" width="73.600" height="2.500" fill="${R}"/>`;
// ---- Flight switches, title tab ----
panel("M120 522H680V576L664 592H136L120 576Z",JUMP&&!LAND?"JUMP":"FLIGHT",138,522,JUMP&&!LAND?62:70);
panel("M292 610H508L490 637H310Z");
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "outland-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><style>@font-face{font-family:Michroma;src:url(${FONT})}</style><svg style="display:block;font-family:Michroma" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", LAND ? "outland-panel-land.png" : JUMP ? "outland-panel-jump.png" : "outland-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
