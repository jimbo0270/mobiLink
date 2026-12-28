// Draws the background of the Gatac Ship page (dusk sky, black neon-lit frames, empty fuel bars, speed panel, title streaks) as
// one picture, renderer/img/gatac-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by
// renderer/gatac.js; coordinates must match it.
//   npx electron tools/make-gatac-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
// "jump" after the script's name draws the panel for quantum travel instead (<maker>-panel-jump.png): the same without the empty gauges.
const JUMP = process.argv.includes("jump");
const CR = "#f7f3ff", VI = "#a78dff", CY = "#74f1ec", PK = "#ff8cc4"; let s = "";
const f=v=>+v.toFixed(1);
const hex=(x,y,w,H,c)=>`M${x+c} ${y}H${x+w-c}L${x+w} ${y+H/2}L${x+w-c} ${y+H}H${x+c}L${x} ${y+H/2}Z`; // the long hexagon every Gatac label sits in
// a hologram line: bright core, a pink and a cyan ghost either side
const holo=(d,c,w,o=1)=>{s+=`<g fill="none" stroke-width="${w}" opacity="${o}"><path d="${d}" stroke="${PK}" opacity=".45" transform="translate(-1.400 0)"/><path d="${d}" stroke="${CY}" opacity=".45" transform="translate(1.400 0)"/><path d="${d}" stroke="${c}"/></g>`};
s+=`<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0a1f"/><stop offset=".42" stop-color="#17173d"/><stop offset=".74" stop-color="#2b2556"/><stop offset=".86" stop-color="#3a2a55"/><stop offset="1" stop-color="#0d0b1e"/></linearGradient>
<radialGradient id="hz" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8f6bd8" stop-opacity=".42"/><stop offset="1" stop-color="#8f6bd8" stop-opacity="0"/></radialGradient>
<linearGradient id="bk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05050a"/><stop offset=".12" stop-color="#23222f"/><stop offset=".22" stop-color="#0b0b12"/><stop offset=".85" stop-color="#08080e"/><stop offset="1" stop-color="#1a1924"/></linearGradient>
<linearGradient id="pn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a5bd0" stop-opacity=".34"/><stop offset="1" stop-color="#3b3290" stop-opacity=".2"/></linearGradient>
<pattern id="sl" width="4" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#fff" stroke-opacity=".035"/></pattern>
<filter id="cl" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .013" numOctaves="4" seed="11"/><feColorMatrix values="0 0 0 0 .66  0 0 0 0 .55  0 0 0 0 .95  1.500 0 0 0 -.72"/></filter>
<filter id="g3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3.500"/></filter><filter id="g9" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="9"/></filter><clipPath id="sa"><rect x="25" y="5" width="750" height="745"/></clipPath></defs>`;
// ---- Dusk sky behind the holograms ----
s+=`<g clip-path="url(#sa)"><rect x="25" y="5" width="750" height="745" fill="url(#sk)"/><rect x="25" y="5" width="750" height="745" filter="url(#cl)" opacity=".34"/><ellipse cx="400" cy="655" rx="430" ry="120" fill="url(#hz)"/>`;
for(let i=0;i<46;i++){const a=(i*137.5)%735+32,b=(i*i*31.7)%330+12;s+=`<circle cx="${f(a)}" cy="${f(b)}" r="${i%7?.6:1.100}" fill="#fff" opacity="${i%3?.3:.6}"/>`}
s+=`</g>`;
// ---- The two glossy black frames beside the seat, lit from inside: they carry the button columns ----
[0,1].forEach(m=>{const F="M25 84L44 64H98L124 96V692L118 702V750H25Z",N="M33 98L50 78H90L112 104V690L106 700V742";s+=`<g transform="${m?"matrix(-1 0 0 1 800 0)":""}"><path d="${F}" fill="#000" opacity=".5" filter="url(#g9)"/><path d="${F}" fill="url(#bk)" stroke="#37354a" stroke-width="1.200"/><path d="${N}" fill="none" stroke="${VI}" stroke-width="7" opacity=".55" filter="url(#g3)"/><path d="${N}" fill="none" stroke="#d8caff" stroke-width="2.400"/><path d="M39 103L53 86H87L104.500 107V688L99 698V742" fill="none" stroke="${VI}" stroke-width="1.300" opacity=".7"/></g>`});
// ---- Empty fuel bars ----
(JUMP?[]:[0,1]).forEach(m=>{const X=x=>m?800-x:x;s+=`<path d="M${X(150)} 352L${X(246)} 132" stroke="#4a4290" stroke-width="13" opacity=".55"/><path d="M${X(137)} 352L${X(233)} 132" stroke="${PK}" stroke-width="1.300" opacity=".6"/><path d="M${X(132)} 356H${X(162)}M${X(228)} 128H${X(258)}" stroke="${CR}" stroke-width="1.500"/>`});
// ---- Speed panel ----
const panel=(x,y,w,H,c)=>{s+=`<path d="${hex(x,y,w,H,c)}" fill="url(#pn)"/><path d="${hex(x,y,w,H,c)}" fill="url(#sl)"/>`;holo(hex(x,y,w,H,c),VI,1.500,.9)};
panel(268,410,264,86,26);
// ---- Title strip, streaks of light, triple chevrons ----
s+=`<path d="M206 607H594L586 635H214Z" fill="#0c0a22" opacity=".75" filter="url(#g3)"/><path d="M226 641H574" stroke="${VI}" stroke-width="3.500"/><path d="M250 648H550" stroke="${PK}" stroke-width="2.500" opacity=".85"/><path d="M280 654H520" stroke="${VI}" stroke-width="1.500" opacity=".7"/>`;
[0,1,2].forEach(i=>{holo(`M${201-i*7+6} 612l-7 9l7 9`,VI,2.200);holo(`M${599+i*7-6} 612l7 9l-7 9`,VI,2.200)});
app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "gatac-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", JUMP ? "gatac-panel-jump.png" : "gatac-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
