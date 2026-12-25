// Draws the background of the Origin Ship page (dark cabin, carbon fibre trim, warm light, black glass panels) as one picture,
// renderer/img/origin-panel.png, 750 x 745 (the safe area). The readings on top are drawn live by renderer/origin.js.
//   npx electron tools/make-origin-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const I = "#c9dcff", RD = "#f2472a";
const f = (v) => +v.toFixed(1); let s = "";
// Twill weave of 3 px threads, like the carbon fibre in the Origin cockpit (user 2026-12-24): "cf" charcoal on the button
// columns, "cg" a lighter neutral graphite as the trim around the glass panels. Colours: gap, low, high and falling part of a thread.
const weave = (id, c) => `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse">` + [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((q) => `<rect x="${q * 3}" y="${r * 3}" width="3.05" height="3.05" fill="${c[(q + r) % 4]}"/>`).join("")).join("") + "</pattern>";
// Polygon with rounded corners: [x,y,r]
const rp=p=>{let d="";p.forEach((c,i)=>{const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length],u=(q)=>{const L=Math.hypot(q[0]-c[0],q[1]-c[1]);return f(c[0]+(q[0]-c[0])/L*c[2])+" "+f(c[1]+(q[1]-c[1])/L*c[2])};d+=(i?"L":"M")+u(a)+"Q"+c[0]+" "+c[1]+" "+u(b)});return d+"Z"};
// box with cut corners [tl,tr,br,bl]: big cuts are angled, small ones rounded
const pane=(x,y,w,H,c)=>{const p=[],k=(X,Y,dx,dy,v)=>v>12?[[X+(dx>0?0:0),Y]]:0;const[a,b,q,e]=c;
 a?p.push([x,y+a,6],[x+a,y,6]):p.push([x,y,9]);b?p.push([x+w-b,y,6],[x+w,y+b,6]):p.push([x+w,y,9]);q?p.push([x+w,y+H-q,6],[x+w-q,y+H,6]):p.push([x+w,y+H,9]);e?p.push([x+e,y+H,6],[x,y+H-e,6]):p.push([x,y+H,9]);return rp(p)};
const panes=[[137,113,526,48,[20,20,0,0]],[137,169,418,242,[0,0,0,0]],[563,169,100,414,[0,0,0,0]],[137,419,418,164,[0,0,0,0]],[137,591,526,78,[0,0,20,20]]].map(q=>pane(...q));
s+=`<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1917"/><stop offset=".4" stop-color="#0d0c0c"/><stop offset="1" stop-color="#050505"/></linearGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#e8b981" stop-opacity=".62"/><stop offset="1" stop-color="#c08a52" stop-opacity="0"/></radialGradient><radialGradient id="cool"><stop offset="0" stop-color="#7fb0ff" stop-opacity=".55"/><stop offset="1" stop-color="#3a6fd0" stop-opacity="0"/></radialGradient>
${weave("cf", ["#070707", "#111110", "#1c1b1a", "#161515"])}${weave("cg", ["#141414", "#232322", "#3a3937", "#2e2d2c"])}
<linearGradient id="cgl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#000" stop-opacity=".12"/><stop offset=".55" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
<linearGradient id="gls" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".22" stop-color="#fff" stop-opacity=".025"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#e8e4de" stop-opacity=".5"/><stop offset=".6" stop-color="#e8e4de" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#dbe7ff"/><stop offset="1" stop-color="#a9c6fb"/></linearGradient>
<linearGradient id="shp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d3e1ff"/><stop offset=".78" stop-color="#a3bff5"/><stop offset="1" stop-color="#7a9ee2"/></linearGradient>
<linearGradient id="shn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".075"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="b3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3"/></filter><filter id="b7" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter><filter id="b22" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="20"/></filter><filter id="fr" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="9"/></filter>
<clipPath id="pc"><path d="${panes.join("")}"/></clipPath><clipPath id="safe"><path d="M25 5H775V750H25Z"/></clipPath></defs>`;
// Cabin behind the glass: dark leather, carbon fibre, warm strip light, cool screen glow, red-orange trim
const bg=`<path d="M25 5H775V750H25Z" fill="url(#bg)"/><path d="M25 5H128L112 60V700L128 750H25ZM775 5H672L688 60V700L672 750H775Z" fill="url(#cf)" opacity=".85"/><path d="M128 5L112 60V700L128 750M672 5L688 60V700L672 750" fill="none" stroke="#000" stroke-width="3"/><path d="M129.5 5L113.5 60V700L129.500 750M670.5 5L686.5 60V700L670.5 750" fill="none" stroke="#6b665f" stroke-width=".8" opacity=".7"/>
<ellipse cx="400" cy="120" rx="330" ry="120" fill="url(#warm)" opacity=".5"/><ellipse cx="190" cy="330" rx="230" ry="190" fill="url(#warm)" opacity=".2"/><ellipse cx="620" cy="480" rx="230" ry="210" fill="url(#warm)" opacity=".16"/>
<g filter="url(#b22)"><path d="M210 590H590V622H210Z" fill="#ffd79a" opacity=".55"/><path d="M150 176L330 420H270L120 220Z" fill="#ffe6c8" opacity=".12"/><circle cx="385" cy="290" r="82" fill="none" stroke="#cfe0ff" stroke-width="14" opacity=".22"/><path d="M640 160L520 430H570L680 220Z" fill="#ffe6c8" opacity=".09"/></g>
<path d="M124.500 176V612L134 640M675.5 176V612L666 640" fill="none" stroke="#5a1508" stroke-width="5"/><path d="M124.500 176V612L134 640M675.5 176V612L666 640" fill="none" stroke="${RD}" stroke-width="2.6"/>`;
s+=`<g clip-path="url(#safe)">${bg}</g>`;
const trim = pane(128, 107, 544, 568, [24, 24, 24, 24]);
s += `<path d="${trim}" transform="translate(0 3)" fill="#000" filter="url(#b7)" opacity=".8"/><path d="${trim}" fill="url(#cg)"/><path d="${trim}" fill="url(#cgl)"/><path d="${trim}" fill="none" stroke="#b9b6b0" stroke-width=".9" opacity=".55"/>`;
s+=`<g filter="url(#b7)" opacity=".75">${panes.map(d=>`<path d="${d}" transform="translate(0 5)" fill="#000"/>`).join("")}</g><g clip-path="url(#pc)"><g filter="url(#fr)">${bg}</g><path d="M25 5H775V750H25Z" fill="#050505" opacity=".62"/>`;
// Reflections across the glass, continuous over all panes
s+=`<path d="M205 100H300L60 700H-35ZM318 100H338L98 700H78ZM640 100H760L520 700H400Z" fill="url(#shn)"/></g>`;
panes.forEach(d=>s+=`<path d="${d}" fill="url(#gls)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="4" opacity=".09" filter="url(#b3)"/><path d="${d}" fill="none" stroke="url(#edge)" stroke-width="1.3"/>`);
// Rings around the ship
s += `<g fill="none" stroke="${I}"><circle cx="392" cy="290" r="86" stroke-opacity=".3"/><circle cx="392" cy="290" r="90" stroke-opacity=".5" stroke-dasharray="1 6.07"/><circle cx="392" cy="290" r="58" stroke-opacity=".13"/></g>`;

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "origin-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "origin-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
