// Draws the casing of the Anvil Ship page (textured paint, tan metal frames, dark glass, screws) as one picture,
// renderer/img/anvil-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by renderer/anvil.js.
//   npx electron tools/make-anvil-panel.js
// Texture strength: the opacity of the "crk" (paint grain) and "mot" (uneven colour) rectangles below.
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
let s = "";
const ch=(x,y,w,H,c)=>`M${x+c} ${y}H${x+w-c}L${x+w} ${y+c}V${y+H-c}L${x+w-c} ${y+H}H${x+c}L${x} ${y+H-c}V${y+c}Z`;
const screw=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><circle r="3.1" fill="#2a2416"/><circle r="2.5" fill="#8d8062"/><path d="M-1.9 0H1.9" stroke="#1d180e"/></g>`;
const frame=(x,y,w,H,b,c,scr)=>{s+=`<path d="${ch(x,y+2,w,H,c)}" fill="#000" filter="url(#sh)" opacity=".85"/><path d="${ch(x,y,w,H,c)}" fill="url(#mt)"/><path d="${ch(x+.7,y+.7,w-1.4,H-1.4,c)}" fill="none" stroke="url(#hi)" stroke-width="1.4"/><path d="${ch(x+b-3,y+b-3,w-2*b+6,H-2*b+6,c-2)}" fill="#2b2415"/><path d="${ch(x+b-3,y+b-3,w-2*b+6,H-2*b+6,c-2)}" fill="none" stroke="url(#lo)" stroke-width="1.2"/><path d="${ch(x+b,y+b,w-2*b,H-2*b,c-3)}" fill="url(#gl)" stroke="#070603" stroke-width="1.5"/>`;
 if(scr)[[x+c*.62+2,y+c*.62+2],[x+w-c*.62-2,y+c*.62+2],[x+c*.62+2,y+H-c*.62-2],[x+w-c*.62-2,y+H-c*.62-2]].forEach((q,i)=>s+=screw(...q,20+i*47))};
s += `<defs><linearGradient id="bg" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#35301f"/><stop offset=".5" stop-color="#262318"/><stop offset="1" stop-color="#191710"/></linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b59c62"/><stop offset=".35" stop-color="#85744a"/><stop offset=".7" stop-color="#655837"/><stop offset="1" stop-color="#4a4028"/></linearGradient>
<linearGradient id="hi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dca0"/><stop offset=".45" stop-color="#a8935d"/><stop offset="1" stop-color="#2a2416"/></linearGradient>
<linearGradient id="lo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a160c"/><stop offset=".55" stop-color="#6d5f3c"/><stop offset="1" stop-color="#cdb478"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#2d281b"/><stop offset="1" stop-color="#1a1710"/></linearGradient>
<linearGradient id="shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fe8bf"/><stop offset="1" stop-color="#2fa888"/></linearGradient>
<pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#000" stroke-opacity=".16"/></pattern>
<filter id="crk" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="2" seed="11" result="n"/><feDiffuseLighting in="n" surfaceScale="1.5" diffuseConstant=".66" lighting-color="#fff"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting></filter><filter id="mot" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008 .011" numOctaves="4" seed="5"/><feColorMatrix values="0 0 0 0 .6  0 0 0 0 .52  0 0 0 0 .33  1.6 0 0 0 -.62"/></filter><filter id="sh" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="3.5"/></filter><filter id="gw" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>`;
s+=`<path d="M25 5H775V750H25Z" fill="url(#bg)"/>`;
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#mot)" opacity=".13"/><g style="mix-blend-mode:overlay"><rect x="25" y="5" width="750" height="745" filter="url(#crk)" opacity=".5"/></g>`;
for(const X of[128.5,671.5])s+=`<path d="M${X} 112V690" stroke="#0c0b07" stroke-width="1.6"/><path d="M${X+1.4} 112V690" stroke="#5a5138" stroke-width=".8" opacity=".6"/>`;
[[137,14],[663,14],[137,741],[663,741],[34,206],[34,690],[766,206],[766,590]].forEach((q,i)=>s+=screw(...q,i*31));
frame(137, 115, 526, 50, 6, 11);        // boost
frame(137, 170, 418, 240, 8, 15, 1);    // ship
frame(137, 415, 418, 168, 8, 15, 1);    // G-load, fuel, speed
frame(561, 170, 102, 413, 8, 15, 1);    // altitude
frame(137, 588, 526, 80, 7, 13, 1);     // flight lamps

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "anvil-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "anvil-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
