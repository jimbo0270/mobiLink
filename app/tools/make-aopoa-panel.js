// Draws the background of the Aopoa Ship page (teal well, line of light, crystal triangles, empty fuel blocks, G-load track,
// metal slats, title bar) as one picture, renderer/img/aopoa-panel.png, 750 x 745 (the safe area). The readings on top are
// drawn live by renderer/aopoa.js; coordinates must match it.
//   npx electron tools/make-aopoa-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
// "jump" after the script's name draws the panel for quantum travel instead (<maker>-panel-jump.png): the same without the empty gauges.
const JUMP = process.argv.includes("jump");
const AO = require("../renderer/aopoa.js"), TRAP = AO.trap;
const TL = "#35e3e0", LT = "#c4fffb", LM = "#c3f52a"; let s = "";
const f=v=>+v.toFixed(1);
s+=`<defs><radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="400" cy="420" r="470"><stop offset="0" stop-color="#0b4a52"/><stop offset=".45" stop-color="#06262d"/><stop offset="1" stop-color="#030b0f"/></radialGradient>
<linearGradient id="we" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#021316"/><stop offset=".45" stop-color="#062e33"/><stop offset="1" stop-color="#0c6a6e"/></linearGradient>
<linearGradient id="me" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b7b4"/><stop offset=".3" stop-color="#6d6e6f"/><stop offset=".72" stop-color="#3d4648"/><stop offset="1" stop-color="#14888b"/></linearGradient>
<linearGradient id="ti" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8fc4"/><stop offset="1" stop-color="#17618f"/></linearGradient>
<filter id="br" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02 .5" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.400 0 0 0 -.6"/></filter>
<filter id="g3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3.500"/></filter><filter id="g9" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="10"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="url(#bg)"/>`;
// ---- Crystal mosaic: bands of small lit triangles, thinning out away from the well ----
{let n=7;const rnd=()=>(n=(n*16807)%2147483647)/2147483647,A=13,H=11;
 const wedge=(x0,x1,y,dir,max)=>{const L=Math.abs(x1-x0),sg=x1>x0?1:-1;for(let r=0;r*H<max;r++)for(let i=0;i<L/A*2;i++){const u=i*A/2,k=1-u/L;if(r*H>max*k-2)continue;const X=x0+sg*u,Y=y+dir*r*H,up=(i+r)%2,b=rnd()*k,a=up?`M${f(X-A/2)} ${Y}L${f(X+A/2)} ${Y}L${f(X)} ${f(Y+dir*H)}Z`:`M${f(X-A/2)} ${f(Y+dir*H)}L${f(X+A/2)} ${f(Y+dir*H)}L${f(X)} ${Y}Z`;s+=`<path d="${a}" fill="${b>.62?"#d8fffd":b>.38?"#5fe6e2":b>.18?"#1f9fa0":"#0f565b"}" stroke="#02090b" stroke-width="1.200"/>`}};
 [-1,1].forEach(m=>{wedge(400+m*122,400+m*272,134,-1,30);wedge(400+m*152,400+m*276,492,1,34)})}
// ---- The well ----
const WR="M286 108H514Q524 108 528 118L574 486Q576 514 548 514H252Q224 514 226 486L272 118Q276 108 286 108Z";
s+=`<path d="${WR}" fill="${TL}" opacity=".35" filter="url(#g9)"/><path d="${WR}" fill="#04191d"/><path d="${TRAP(0)}" fill="url(#we)"/>`;
s+=`<path d="${TRAP(0)}" fill="none" stroke="${TL}" stroke-width="2" opacity=".85"/>`;
// The line of light that runs across the dash and round the well
const LI="M112 484H196Q214 484 220 496Q230 520 254 520H546Q570 520 580 496Q586 484 604 484H688";
s+=`<path d="${WR}" fill="none" stroke="${TL}" stroke-width="7" opacity=".5" filter="url(#g3)"/><path d="${WR}" fill="none" stroke="${LT}" stroke-width="2.400"/><path d="${LI}" fill="none" stroke="${TL}" stroke-width="8" opacity=".6" filter="url(#g3)"/><path d="${LI}" fill="none" stroke="#eafffe" stroke-width="2.600"/><path d="M112 489.500H194Q209 490 215 500Q226 525.500 254 525.500H546Q574 525.500 585 500Q591 490 606 489.500H688" fill="none" stroke="${TL}" stroke-width="1.200" opacity=".7"/>`;
// ---- Empty fuel blocks, leaning with the edge of the well ----
const lean=y=>(y-454)*46/368;
if(!JUMP)[584,625].forEach(x=>{for(let i=0;i<10;i++){const y1=454-i*27.5,y0=y1-22;s+=`<path d="M${f(x+lean(y0))} ${y0}h32L${f(x+32+lean(y1))} ${y1}h-32Z" fill="#0b3b4c" fill-opacity=".8" stroke="#3a93b8"/>`}});
// ---- G-load track, in its zones: from 5 G amber, from 9 G red ----
if(!JUMP)for(let i=0;i<76;i++){const v=i/76;s+=`<path d="M${134+i*7} 575l5 -13" stroke="${v<1/3?"#17606a":v<.6?"#6b4a12":"#6a221f"}" stroke-width="2.600"/>`}
if(!JUMP)s+=`<path d="M132 557h-6v23h6M668 557h6v23h-6" fill="none" stroke="${TL}" stroke-width="1.800"/>`;
// ---- Brushed-metal slats of the flight indicators ----
for(let i=0;i<8;i++){const p=AO.slat(i);s+=`<clipPath id="m${i}"><path d="${p}"/></clipPath><path d="${p}" fill="url(#me)"/><rect x="${i>3?407+(i-4)*68:121+i*68}" y="589" width="80" height="46" filter="url(#br)" opacity=".5" clip-path="url(#m${i})"/><path d="${p}" fill="#04191d" opacity=".42"/>`}
// ---- Title bar between two lime boxes ----
s+=`<path d="M205 645h46l-6 24h-46Z" fill="#0a2a24" stroke="${LM}" stroke-width="1.600"/><path d="M549 645h46l6 24h-46Z" fill="#0a2a24" stroke="${LM}" stroke-width="1.600"/><path d="M258 645H542L548 669H252Z" fill="url(#ti)" stroke="#69c3f2"/>`;
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "aopoa-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", JUMP ? "aopoa-panel-jump.png" : "aopoa-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
