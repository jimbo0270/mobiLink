// Draws the background of the Aegis Ship page (bronze gunmetal castings around two screens, plates behind the side buttons,
// white brackets, title bar) as one picture, renderer/img/aegis-panel.png, 750 x 745 (the safe area). The readings on top are
// drawn live by renderer/aegis.js; coordinates must match it.
//   npx electron tools/make-aegis-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const f = (v) => +v.toFixed(1); let s = "";
s+=`<defs><linearGradient id="fc" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#5a4e3f"/><stop offset=".14" stop-color="#40382f"/><stop offset=".55" stop-color="#2d2823"/><stop offset=".85" stop-color="#3a332a"/><stop offset="1" stop-color="#584c39"/></linearGradient>
<linearGradient id="ed" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#b5a283"/><stop offset=".25" stop-color="#6e614e"/><stop offset=".7" stop-color="#3a342b"/><stop offset="1" stop-color="#12100d"/></linearGradient>
<linearGradient id="ch" x1="0" y1="0" x2=".15" y2="1"><stop offset="0" stop-color="#15120f"/><stop offset=".45" stop-color="#3d352a"/><stop offset=".8" stop-color="#8c7755"/><stop offset="1" stop-color="#cdb07a"/></linearGradient>
<linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c4337"/><stop offset=".4" stop-color="#322c26"/><stop offset="1" stop-color="#26221d"/></linearGradient>
<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="4"/></filter><pattern id="ht" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M-2 11L11 -2M-2 2L2 -2M7 11L11 7" stroke="#bff3fa" stroke-opacity=".32" stroke-width="1.4"/></pattern>
<filter id="fg" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .92  0 0 0 0 .8  1.3 0 0 0 -.58"/></filter>
<filter id="sm" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".007 .012" numOctaves="3" seed="21"/><feColorMatrix values="0 0 0 0 .72  0 0 0 0 .62  0 0 0 0 .46  2.2 0 0 0 -1.02"/></filter>
<filter id="wr" filterUnits="userSpaceOnUse" x="20" y="0" width="760" height="755"><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 -4.6" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>`;
// Polygon with rounded corners
const rpoly=(p,r)=>p.map((q,i)=>{const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length],R=Array.isArray(r)?r[i]:r,t=(u)=>{const l=Math.hypot(u[0]-q[0],u[1]-q[1]),k=Math.min(R,l/2)/l;return f(q[0]+(u[0]-q[0])*k)+" "+f(q[1]+(u[1]-q[1])*k)};return (i?"L":"M")+t(a)+"Q"+q[0]+" "+q[1]+" "+t(b)}).join("")+"Z";
const hex=(y0,ym,y1,st,sb,n)=>[[131+st+n*.9,y0+n],[669-st-n*.9,y0+n],[669-n*1.05,ym],[669-sb-n*.9,y1-n],[131+sb+n*.9,y1-n],[131+n*1.05,ym]];
const UP=[108,366,445,26,18],LO=[449,505,672,18,26];
s+=`<path d="M25 5H775V750H25Z" fill="#0d0b0a"/>`;
const side=(x,y,w,H)=>{const d=rpoly([[x,y],[x+w,y],[x+w,y+H],[x,y+H]],14);s+=`<path d="${d}" fill="url(#pl)"/><path d="${d}" fill="none" stroke="url(#ed)" stroke-width="1.6"/>`};
side(27,92,100,657);side(673,92,100,582);
[UP,LO].forEach(a=>{const o=hex(...a,0),i=hex(...a,13),g=hex(...a,18.5),d=rpoly(o,20),k=rpoly(i,14),e=rpoly(g,11);
 s+=`<path d="${d}" transform="translate(0 4)" fill="#000" filter="url(#sh)"/><path d="${d}" fill="url(#ed)"/><path d="${rpoly(hex(...a,4),18)}" fill="url(#fc)"/><path d="${rpoly(hex(...a,4),18)}" fill="none" stroke="#0d0b09" stroke-width=".8" opacity=".6"/><path d="${k}" fill="url(#ch)"/><path d="${k}" fill="none" stroke="#0c0a08" stroke-width="1" opacity=".55"/><path d="${e}" fill="#020303"/><path d="${e}" fill="none" stroke="#000" stroke-width="1.6"/><path d="${rpoly(hex(...a,1.2),19)}M0 0" fill="none" stroke="#d8c39a" stroke-width="1.1" filter="url(#wr)" opacity=".5"/><path d="${rpoly(hex(...a,13.4),14)}" fill="none" stroke="#e6cf9f" stroke-width="1" filter="url(#wr)" opacity=".55"/>`});
{const hole=[UP,LO].map(a=>rpoly(hex(...a,18.5),11)).join("");s+=`<clipPath id="mc"><path clip-rule="evenodd" d="M25 5H775V750H25Z${hole}"/></clipPath><g clip-path="url(#mc)"><rect x="25" y="5" width="750" height="745" filter="url(#sm)" opacity=".1"/><rect x="25" y="5" width="750" height="745" filter="url(#fg)" opacity=".13"/></g>`}
// Title bar at the foot of the upper screen (the title itself is the page header's)
s+=`<path d="M223 399h3v24h-3z" fill="#eefafc"/><path d="M229 401H623V421H229Z" fill="#2a7f8d"/><path d="M229 401H623V421H229Z" fill="url(#ht)"/>`;
// White brackets around the button groups
const br=(x,y,w,H)=>{s+=`<path d="M${x} ${y+9}V${y}H${x+w}V${y+9}M${x} ${y+H-9}V${y+H}H${x+w}V${y+H-9}" fill="none" stroke="#efe9dc" stroke-width="2.2" opacity=".9"/>`};
br(676,134,90,175);br(676,369,90,175);br(676,604,90,58);br(34,134,90,175);br(34,369,90,175);
s+=`<path d="M34 613V604H124V613M34 737V746.500H109" fill="none" stroke="#efe9dc" stroke-width="2.2" opacity=".9"/>`;

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "aegis-panel-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const w = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await w.loadFile(tmp); w.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1200));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "aegis-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp);
  console.log("wrote " + out); app.quit();
});
