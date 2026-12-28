// Draws the background of the Argo Ship page (moulded casing, name plate, chamfered frame, slate glass, empty fuel bars, title
// bar, vents) as one picture, renderer/img/argo-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by
// renderer/argo.js; coordinates must match it.
//   npx electron tools/make-argo-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
// "jump" after the script's name draws the panel for quantum travel instead (<maker>-panel-jump.png): the same without the empty gauges.
const JUMP = process.argv.includes("jump");
const SA = "#ff9d78", SG = "#a9b0ab", TR = "#474f50"; let s = "";
const cham=(x,y,w,H,c)=>`M${x+c} ${y}H${x+w-c}L${x+w} ${y+c}V${y+H-c}L${x+w-c} ${y+H}H${x+c}L${x} ${y+H-c}V${y+c}Z`;
s+=`<defs><linearGradient id="pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454b45"/><stop offset=".5" stop-color="#343a36"/><stop offset="1" stop-color="#242926"/></linearGradient>
<linearGradient id="fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b726a"/><stop offset=".06" stop-color="#434a45"/><stop offset=".9" stop-color="#2b302d"/><stop offset="1" stop-color="#171a18"/></linearGradient>
<linearGradient id="sc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#31383a"/><stop offset="1" stop-color="#252b2d"/></linearGradient>
<radialGradient id="vg" cx=".5" cy=".4" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
<pattern id="gd" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0H4M0 0V4" stroke="#000" stroke-opacity=".16"/></pattern>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 .9  1.1 0 0 0 -.55"/></filter>
<filter id="b8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter></defs>`;
// ---- Moulded utility panel: grey-green, seams, screws, a strip of slanted vents ----
s+=`<rect x="25" y="5" width="750" height="745" fill="url(#pt)"/>`;
const seam=d=>{s+=`<path d="${d}" fill="none" stroke="#0e100f" stroke-width="2.500"/><path d="${d}" fill="none" stroke="#8b9389" stroke-opacity=".28" stroke-width="1" transform="translate(1.500 1.800)"/>`};
seam("M25 56H112L122 66V694L112 704H25");seam("M775 56H688L678 66V672L688 682H775");seam("M112 56H688");
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".1"/><rect x="25" y="5" width="750" height="745" fill="url(#vg)"/>`;
// Main frame: thick chamfered bezel with an inner step, then the slate glass
s+=`<path d="${cham(130,106,540,560,22)}" fill="#000" opacity=".6" transform="translate(0 6)" filter="url(#b8)"/><path d="${cham(130,106,540,560,22)}" fill="url(#fr)" stroke="#0c0e0d" stroke-width="2"/><path d="${cham(137,113,526,546,18)}" fill="none" stroke="#0f1211" stroke-width="2"/><path d="${cham(138.500,114.500,523,543,17)}" fill="none" stroke="#8b9389" stroke-opacity=".3"/>
<path d="${cham(144,120,512,532,14)}" fill="url(#sc)" stroke="#090b0a" stroke-width="4"/><path d="${cham(146,122,508,528,13)}" fill="url(#gd)"/>`;
const line=(x,y,w)=>{s+=`<path d="M${x} ${y}h${w}" stroke="${SA}" stroke-width="1.500"/>`};
// ---- Dividers, empty fuel bars, title bar ----
line(160,220,90);line(160,306,90);line(160,460,480);line(160,572,42);line(208,572,384);line(598,572,42);
if(!JUMP)[556,608].forEach(x=>{for(let i=0;i<20;i++)s+=`<rect x="${x+8}" y="${(425-i*12.7).toFixed(1)}" width="18" height="8.500" fill="${TR}"/>`;
 s+=`<path d="M${x+3} 178h-4v258h4M${x+31} 178h4v258h-4" fill="none" stroke="${SG}" stroke-opacity=".5" stroke-width="1.300"/>`});
s+=`<rect x="160" y="576" width="42" height="34" fill="#454038"/><rect x="208" y="576" width="384" height="34" fill="${SA}"/><rect x="598" y="576" width="42" height="34" fill="#454038"/>`;
// slanted vents under the frame
for(let i=0;i<34;i++)s+=`<path d="M${152+i*15} 692l8 -13" stroke="#0d0f0e" stroke-width="4.500" stroke-linecap="round"/><path d="M${154+i*15} 693l8 -13" stroke="#8b9389" stroke-opacity=".22" stroke-width="1"/>`;
// The plate the ship's name is stamped in
s+=`<path d="${cham(438,63,226,35,6)}" fill="#272c29" stroke="#0e100f" stroke-width="2"/><path d="${cham(439.500,64.500,223,32,5)}" fill="none" stroke="#8b9389" stroke-opacity=".35"/>`;
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "argo-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", JUMP ? "argo-panel-jump.png" : "argo-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
