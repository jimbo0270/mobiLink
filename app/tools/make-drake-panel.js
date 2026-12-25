// Draws the metalwork of the Drake Ship page (casing, plates, bevels, wear, hazard stripe, screen frames) as one picture,
// renderer/img/drake-panel.png, 750 x 745 (the safe area). The instruments on top are drawn live by renderer/drake.js.
//   npx electron tools/make-drake-panel.js
// Wear can be tuned below: chips = paint chips, scr = scratches, mot = strength of the discolouring.
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const f = (v) => +v.toFixed(1);
const box = (l, t, w, h, s) => `<div style="position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;box-sizing:border-box;${s}"></div>`;
// Light wear: uneven patina, fine scratches, and paint chipped to bare metal along the edges. Always drawn under text and gauges.
let wid=0;const wear=(X,Y,w,hh,{chips=6,scr=5,mot=.5,rad=7}={})=>{const id="w"+(++wid);let sd=wid*7919+13;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;let s="";
 for(let k=0;k<scr;k++){const x=R()*w,y=R()*hh,l=8+R()*34,a=(R()-.5)*1.1+(R()<.3?1.4:0),c=R()<.6;s+=`<path d="M${f(x)} ${f(y)}q${f(l*Math.cos(a)/2)} ${f(l*Math.sin(a)/2+R()*2-1)} ${f(l*Math.cos(a))} ${f(l*Math.sin(a))}" stroke="${c?"#b3a58e":"#0e0b08"}" stroke-width="${f(.5+R()*.5)}" opacity="${(.16+R()*.24).toFixed(2)}"/>`}
 for(let k=0;k<chips;k++){const e=Math.floor(R()*4),corner=R()<.5,along=corner?(R()<.5?R()*.08:1-R()*.08):R(),L=3+R()*9,D=1.2+R()*2.6;const pts=[];for(let j=0;j<=6;j++){const u=-L/2+L*j/6;pts.push([u,(j%6?D*(.45+R()*.7):0)])}
  const m=e==0?[along*w,0,0]:e==1?[w,along*hh,90]:e==2?[along*w,hh,180]:[0,along*hh,270];
  s+=`<g transform="translate(${f(m[0])} ${f(m[1])}) rotate(${m[2]})"><path d="M${pts.map(p=>f(p[0])+" "+f(p[1]+.9)).join("L")}Z" fill="#14100c" opacity=".7"/><path d="M${pts.map(p=>f(p[0])+" "+f(p[1])).join("L")}Z" fill="${R()<.3?"#8a5a3c":"#8d8271"}" opacity=".8"/></g>`}
 return `<svg aria-hidden="true" style="position:absolute;left:${X}px;top:${Y}px;border-radius:${rad}px;overflow:hidden;pointer-events:none" width="${w}" height="${hh}" fill="none"><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".007 .012" numOctaves="4" seed="${wid*3}"/><feColorMatrix values="0 0 0 0 .52  0 0 0 0 .34  0 0 0 0 .19  1.5 0 0 0 -.55"/></filter><filter id="${id}d" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".05 .006" numOctaves="4" seed="${wid*3+1}"/><feColorMatrix values="0 0 0 0 .04  0 0 0 0 .03  0 0 0 0 .02  0 1.5 0 0 -.55"/></filter><rect width="${w}" height="${hh}" filter="url(#${id})" opacity="${mot}"/><rect width="${w}" height="${hh}" filter="url(#${id}d)" opacity="${(mot*1.6).toFixed(2)}"/>${s}</svg>`};
const screw = (X, Y) => `<svg style="position:absolute;left:${X - 5}px;top:${Y - 5}px" width="10" height="10"><circle cx="5" cy="5" r="4.6" fill="#8f9a92" stroke="#191613"/><path d="M2 ${3 + (X * 7) % 4}L8 ${7 - (X * 7) % 4}" stroke="#2a302d" stroke-width="1.4"/></svg>`;
// Raised plate: lit from the top left, bevelled rim over the wear, dark seam and shadow around it.
const plate = (X, Y, w, h) => box(X, Y, w, h, "background:linear-gradient(170deg,#3d3730,#2c2722);border-radius:7px;box-shadow:0 0 0 1px #0d0b09,0 3px 6px 1px rgba(0,0,0,.6)") +
  wear(X, Y, w, h, { chips: Math.round((w + h) / 45), scr: Math.round(w * h / 3200), mot: 0.2 }) +
  box(X, Y, w, h, "border-radius:7px;box-shadow:inset 1px 1px 0 #94897a,inset 2px 2px 1px rgba(150,138,120,.45),inset -1px -1px 0 #0f0c0a,inset -3px -3px 2px rgba(0,0,0,.45)");
// Safe-area coordinates; keep in step with renderer/drake.js.
let h = box(0, 0, 750, 745, "background:linear-gradient(180deg,#37322c,#28241f)") + wear(0, 0, 750, 745, { chips: 22, scr: 55, mot: 0.24, rad: 0 });
h += plate(112, 55, 526, 50) + [[120, 63], [630, 63], [120, 97], [630, 97]].map((q) => screw(...q)).join(""); // header
h += box(112, 108, 526, 7, "background:repeating-linear-gradient(125deg,#a8512f 0 13px,#a59a8a 13px 26px);opacity:.85") + wear(112, 108, 526, 7, { chips: 14, scr: 12, mot: 0.3, rad: 0 });
h += plate(112, 120, 102, 266) + plate(536, 120, 102, 266); // speed and altitude drums
h += box(222, 120, 306, 266, "background:linear-gradient(160deg,#4d463d,#2a2520 45%,#1b1815);border-radius:9px;box-shadow:0 0 0 1px #0d0b09,0 3px 7px 1px rgba(0,0,0,.65),inset 1px 1px 0 #a39786,inset -1px -1px 0 #0f0c0a"); // ship screen frame
h += plate(112, 394, 130, 150) + plate(508, 394, 130, 150) + plate(250, 394, 250, 150); // boost, G-load, fuel
h += plate(112, 552, 526, 36); // AGL, vertical speed, air
h += box(112, 596, 526, 69, "background:#0f0c09;border-radius:9px;border:4px solid;border-color:#5a5146 #26211c #1d1915 #494137;box-shadow:0 0 0 1px #0d0b09,0 3px 7px 1px rgba(0,0,0,.65),inset 0 3px 6px #000"); // lamps

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "drake-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden">${h}</body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "drake-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
