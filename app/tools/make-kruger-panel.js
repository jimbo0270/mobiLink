// Draws the background of the Kruger Ship page (bronze dashboard, leather and gold chrome trim, black glass with its tail fins,
// the three dial faces) as one picture, renderer/img/kruger-panel.png, 750 x 745 (the safe area). The readings on top are
// drawn live by renderer/kruger.js; coordinates must match it.
//   npx electron tools/make-kruger-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const CR = "#fff3cf", AM = "#ffbe3d", R = "#ff5a48", SG = "#b9c1a4", DM = "#8d927c", TR = "#20261f"; let s = "";
const f=v=>+v.toFixed(1), pt=(cx,cy,r,a)=>f(cx+r*Math.sin(a*Math.PI/180))+" "+f(cy-r*Math.cos(a*Math.PI/180));
const arc=(cx,cy,r,a,b)=>`M${pt(cx,cy,r,a)}A${r} ${r} 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${pt(cx,cy,r,b)}`;
const track=(d,w)=>{s+=`<path d="${d}" fill="none" stroke="${TR}" stroke-width="${w}"/>`};
s+=`<defs><linearGradient id="pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2415"/><stop offset=".13" stop-color="#5c4c2e"/><stop offset=".45" stop-color="#6d5b39"/><stop offset=".72" stop-color="#4f4128"/><stop offset="1" stop-color="#2a2114"/></linearGradient>
<radialGradient id="vg" cx=".5" cy=".45" r=".75"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<linearGradient id="ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8"/><stop offset=".22" stop-color="#d2ad6a"/><stop offset=".5" stop-color="#5e4522"/><stop offset=".74" stop-color="#c9a562"/><stop offset=".9" stop-color="#fff0c4"/><stop offset="1" stop-color="#8a6a38"/></linearGradient>
<radialGradient id="gl" cx=".5" cy=".25" r=".9"><stop offset="0" stop-color="#171b16"/><stop offset=".55" stop-color="#0a0c0a"/><stop offset="1" stop-color="#040504"/></radialGradient>
<linearGradient id="ox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a3a22"/><stop offset="1" stop-color="#3f140a"/></linearGradient>
<linearGradient id="fn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a8e80" stop-opacity=".12"/><stop offset="1" stop-color="#b9bda9" stop-opacity=".5"/></linearGradient>
<linearGradient id="rf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .7  1.1 0 0 0 -.55"/></filter>
<filter id="b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="b8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter></defs>`;
// ---- Dash: bronze paint, sculpted with two sweeping body lines ----
s+=`<rect x="25" y="5" width="750" height="745" fill="url(#pt)"/><clipPath id="sa"><rect x="25" y="5" width="750" height="745"/></clipPath><g clip-path="url(#sa)">`;
const sweep="M25 118C150 96 250 96 400 104C550 96 650 96 775 118";
s+=`<path d="${sweep}V5H25Z" fill="#000" opacity=".34" filter="url(#b8)"/><path d="${sweep}" fill="none" stroke="#e8cf95" stroke-opacity=".4" stroke-width="1.6"/>`;
[[1,0],[-1,800]].forEach(q=>s+=`<g transform="matrix(${q[0]} 0 0 1 ${q[1]} 0)"><path d="M25 760C118 700 128 560 128 420C128 300 122 180 132 108" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="7" filter="url(#b3)"/><path d="M29 760C122 700 131.500 560 131.500 420C131.500 300 125.500 180 135.500 108" fill="none" stroke="#f0d9a2" stroke-opacity=".32" stroke-width="1.500"/></g>`);
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".13"/><rect x="25" y="5" width="750" height="745" fill="url(#vg)"/></g>`;
// a glass pod: leather trim under it, gold chrome round it
const pod=(d,w=4)=>{s+=`<g><path d="${d}" fill="#000" opacity=".6" transform="translate(0 7)" filter="url(#b8)"/><path d="${d}" fill="none" stroke="url(#ox)" stroke-width="17" stroke-linejoin="round" transform="translate(0 2)"/><path d="${d}" fill="url(#gl)" stroke="#120d06" stroke-width="${w+4.5}"/><path d="${d}" fill="none" stroke="url(#ch)" stroke-width="${w}"/></g>`};
const circ=(x,y,r)=>`M${x-r} ${y}A${r} ${r} 0 1 1 ${x+r} ${y}A${r} ${r} 0 1 1 ${x-r} ${y}Z`;
const GL="M216 113C300 106 500 106 584 113C638 118 659 172 659 236C659 304 634 354 574 364C500 374 300 374 226 364C166 354 141 304 141 236C141 172 162 118 216 113Z";
// chrome spear tying the three dials together
s+=`<path d="M136 498L216 490H584L664 498L584 506H216Z" fill="url(#ch)" stroke="#120d06" stroke-width="1.500"/>`;
pod(GL,4.5);pod(circ(216,498,63));pod(circ(584,498,63));pod(circ(400,488,94),5);pod("M178 606H622A18 18 0 0 1 622 642H178A18 18 0 0 1 178 606Z",3);
s+=`<path d="M216 117C300 110 500 110 584 117C610 120 628 138 640 160C540 142 260 142 160 160C172 138 190 120 216 117Z" fill="url(#rf)" opacity=".7"/>`;
// ---- Tail fins at both ends of the glass, and the frame of the flight indicators ----
s+=`<clipPath id="gc"><path d="${GL}" transform="translate(400 238) scale(.965 .94) translate(-400 -238)"/></clipPath>`;
[0,1].forEach(m=>{const X=v=>m?800-v:v;
 s+=`<g clip-path="url(#gc)">`+[0,1,2,3].map(i=>`<g transform="${m?"matrix(-1 0 0 1 800 0)":""}"><rect x="${146+i*13}" y="120" width="10" height="66" fill="url(#fn)"/><rect x="${146+i*13}" y="288" width="10" height="66" fill="url(#fn)"/></g>`).join("")+`</g><path d="M${X(150)} 192H${X(226)}M${X(150)} 282H${X(226)}" stroke="${SG}" stroke-opacity=".7" stroke-width="1.300"/><rect x="${m?566:227}" y="190" width="7" height="94" rx="1.500" fill="${SG}" opacity=".75"/>`});
// ---- Dial faces: speed, fuel, G-load ----
track(arc(400,488,77,-135,135),12);
for(let i=0;i<=30;i++){const a=-135+i*9;s+=`<path d="M${pt(400,488,i%5?85:84,a)}L${pt(400,488,i%5?88:89.500,a)}" stroke="${i%5?DM:CR}" stroke-width="${i%5?1:1.800}"/>`}
track(arc(216,498,51,-172,-8),9);track(arc(216,498,51,172,8),9);s+=`<path d="M190 503h52" stroke="${SG}" stroke-opacity=".4"/>`;
track(arc(584,498,51,-135,135),9);
s+=`<path d="${arc(584,498,58,-45,25.500)}" fill="none" stroke="${AM}" stroke-width="2.500"/><path d="${arc(584,498,58,27,135)}" fill="none" stroke="${R}" stroke-width="2.500"/>`;
s+=`<path d="M232 612V636M568 612V636" stroke="${SG}" stroke-opacity=".5" stroke-width="1.300"/>`;
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "kruger-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "kruger-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
