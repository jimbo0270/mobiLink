// Draws the pictures of the Mirai Ship page: renderer/img/mirai-panel.png, 750 x 745 (the safe area: navy hull sides, screen bezel,
// bronze switch panel, title bar), and what is seen through the glass, 558 x 450: mirai-sky.png (faint clouds) and
// mirai-space.png (stars and faint nebula; no stars behind the readings). Keep both dark and quiet (user: subtle).
// The readings on top are drawn live by renderer/mirai.js; coordinates must match it.
//   npx electron tools/make-mirai-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const PK = "#ff5f7e", RD = "#e2483a", CM = "#e9dcc0"; let s = "";
const f=v=>+v.toFixed(1);
s+=`<defs><linearGradient id="nv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3b63"/><stop offset=".5" stop-color="#1b2745"/><stop offset="1" stop-color="#121a31"/></linearGradient>
<linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a7750"/><stop offset=".3" stop-color="#5d5240"/><stop offset=".75" stop-color="#443d33"/><stop offset="1" stop-color="#6d5c3c"/></linearGradient>
<linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5c60"/><stop offset=".25" stop-color="#eef0f1"/><stop offset=".5" stop-color="#8b8e92"/><stop offset=".8" stop-color="#33353a"/><stop offset="1" stop-color="#7c7664"/></linearGradient>
<linearGradient id="tb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c62a8"/><stop offset="1" stop-color="#3d4280"/></linearGradient>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.300 0 0 0 -.55"/></filter>
<filter id="g3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="#0c0d10"/>`;
function GLASS(SP){const B='x="121" y="56" width="558" height="450"',nz=(id,bf,o,sd,m)=>'<filter id="'+id+'" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="'+bf+'" numOctaves="'+o+'" seed="'+sd+'"/><feColorMatrix values="'+m+'"/></filter>';
 let g='<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22384f"/><stop offset=".6" stop-color="#3a5266"/><stop offset="1" stop-color="#4a5c69"/></linearGradient><linearGradient id="sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b0f1c"/><stop offset="1" stop-color="#090a13"/></linearGradient><linearGradient id="sd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0f18" stop-opacity=".5"/><stop offset=".3" stop-color="#0a0f18" stop-opacity=".12"/><stop offset=".72" stop-color="#0a0f18" stop-opacity=".12"/><stop offset="1" stop-color="#0a0f18" stop-opacity=".5"/></linearGradient>'
 +nz("c1",".0052 .0082",4,18,"0 0 0 0 .88  0 0 0 0 .92  0 0 0 0 .96  3 0 0 0 -1.32")+nz("c2",".007 .012",3,23,"0 0 0 0 .10  0 0 0 0 .16  0 0 0 0 .23  2.4 0 0 0 -1.05")
 +nz("n1",".005 .007",4,7,"0 0 0 0 .47  0 0 0 0 .30  0 0 0 0 .80  2.8 0 0 0 -1.28")+nz("n2",".006 .009",4,31,"0 0 0 0 .16  0 0 0 0 .55  0 0 0 0 .66  2.8 0 0 0 -1.36")+'</defs><g>';
 if(!SP)g+='<rect '+B+' fill="url(#sk)"/><rect '+B+' filter="url(#c1)" opacity=".36"/><rect '+B+' filter="url(#c2)" opacity=".3"/>';
 else{g+='<rect '+B+' fill="url(#sp)"/><rect '+B+' filter="url(#n1)" opacity=".42"/><rect '+B+' filter="url(#n2)" opacity=".34"/>';let n=41;const q=()=>(n=(n*16807)%2147483647)/2147483647;for(let i=0;i<230;i++){const x=121+q()*558,y=56+q()*450,b=q(),t=1;if((x<262&&(y<214||y>458))||x>562||(y<150&&x>355&&x<460)||(y>420&&x>350&&x<455)||(y<104)||(y>462&&x<395))continue;g+='<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(.5+b*b*.9)+'" fill="'+(b>.8?"#ffe9d2":"#dfe8ff")+'" opacity="'+f((.25+b*.5)*t)+'"/>'}}
 return g+'<rect '+B+' fill="url(#sd)"/></g>'}
// ---- Navy hull panels down both sides, cream lines and red trim ----
[1,-1].forEach(m=>{const X=v=>m>0?v:800-v;s+=`<path d="M${X(25)} 5H${X(108)}V650L${X(92)} 750H${X(25)}Z" fill="url(#nv)"/><path d="M${X(103)} 60V648L${X(87)} 750" fill="none" stroke="${CM}" stroke-width="1.300" opacity=".8"/><path d="M${X(108)} 60V650L${X(92)} 750" fill="none" stroke="${RD}" stroke-width="2.200"/>`});
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".28"/>`;
const screw=(x,y,a)=>{s+=`<circle cx="${x}" cy="${y}" r="5" fill="#2c2820" stroke="#a8956a" stroke-width="1"/><path d="M${x-3} ${y}h6" stroke="#0c0b09" stroke-width="1.600" transform="rotate(${a} ${x} ${y})"/>`};
// ---- Bezel of the glass ----
s+=`<rect x="115" y="50" width="570" height="462" rx="16" fill="#08090a" stroke="#4d4636" stroke-width="1.200"/>`;
// ---- Bronze switch panel: a toggle and a lamp for each flight indicator ----
s+=`<rect x="115" y="519" width="570" height="112" rx="12" fill="url(#bz)" stroke="#a8956a" stroke-width="1"/><clipPath id="pp"><rect x="115" y="519" width="570" height="112" rx="12"/></clipPath><rect x="115" y="519" width="570" height="112" filter="url(#gr)" opacity=".4" clip-path="url(#pp)"/>`;
screw(127,531,20);screw(673,531,70);screw(127,619,-30);screw(673,619,0);
for(let i=0;i<8;i++){const x=f(166+i*66.9);s+=`<rect x="${f(x-15)}" y="549" width="30" height="52" rx="3" fill="#0d0d0e" stroke="#2b261d"/><path d="M${f(x-19)} 552v46M${f(x+19)} 552v46" stroke="#17150f" stroke-width="4"/><circle cx="${x}" cy="575" r="10.500" fill="url(#cr)" stroke="#0c0c0d"/><circle cx="${x}" cy="575" r="6.500" fill="#1a1b1d"/>`}
// ---- Title between two red boxes ----
s+=`<rect x="115" y="638" width="570" height="62" rx="12" fill="#121316" stroke="#4d4636"/><rect x="260" y="646" width="280" height="24" rx="3" fill="url(#tb)" stroke="#a9b3f2"/>`;
[196,546].forEach((x,i)=>{s+=`<rect x="${x}" y="646" width="58" height="24" rx="3" fill="#1c1316" stroke="${PK}" stroke-width="1.500"/><path d="${i?`M${x+66} 672l10 -28M${x+73} 672l10 -28`:`M${x-18} 672l10 -28M${x-25} 672l10 -28`}" stroke="${RD}" stroke-width="2.600"/>`});

const SHEEN = '<path d="M121 56H300L190 230L121 330Z" fill="#fff" opacity=".03"/>';
app.whenReady().then(async () => {
  for (const [name, w, h, box, body] of [["panel", 750, 745, "25 5 750 745", s], ["sky", 558, 450, "121 56 558 450", GLASS(false) + SHEEN], ["space", 558, 450, "121 56 558 450", GLASS(true) + SHEEN]]) {
    const tmp = path.join(os.tmpdir(), "mirai-" + name + "-" + process.pid + ".html");
    fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="${w}" height="${h}" viewBox="${box}">${body}</svg></body>`);
    const win = new BrowserWindow({ width: w, height: h, useContentSize: true, show: false, frame: false });
    await win.loadFile(tmp); win.webContents.setZoomFactor(1);
    await new Promise((r) => setTimeout(r, 1000));
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: w, height: h });
    const out = path.join(__dirname, "..", "renderer", "img", "mirai-" + name + ".png");
    fs.writeFileSync(out, img.resize({ width: w, height: h }).toPNG()); fs.unlinkSync(tmp); console.log("wrote " + out);
  }
  app.quit();
});
