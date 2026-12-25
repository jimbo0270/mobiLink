// Draws the picture behind the Banu Ship page: renderer/img/banu-panel.png, 750 x 745 (the safe area): dark dash, copper seams,
// olive glass panels, the title strip, and faint linked dots (decoration only, user). The readings on top are drawn live by
// renderer/banu.js; coordinates must match it.
//   npx electron tools/make-banu-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const CP = "#f3ab82", LM = "#e2fb62"; let s = "";
const f=v=>+v.toFixed(1),poly=p=>"M"+p.map(q=>q.join(" ")).join("L")+"Z";
s+=`<defs><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#564726"/><stop offset=".55" stop-color="#372d19"/><stop offset="1" stop-color="#241d11"/></linearGradient>
<radialGradient id="hx" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#5a4e2a"/><stop offset=".6" stop-color="#3a311b"/><stop offset="1" stop-color="#211a0f"/></radialGradient>
<linearGradient id="bz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b241b"/><stop offset=".5" stop-color="#15120e"/><stop offset="1" stop-color="#0c0a08"/></linearGradient>
<pattern id="hc" width="12" height="20.800" patternUnits="userSpaceOnUse"><path d="M6 0V3.500L12 7V13.900L6 17.300L0 13.900V7L6 3.500M6 17.300V20.800" fill="none" stroke="#f3ab82" stroke-width=".7" opacity=".13"/></pattern>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="6"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.300 0 0 0 -.55"/></filter>
<filter id="g4" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="4"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="url(#bz)"/><rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".4"/>`;
// ---- Lit copper seams beside the button columns ----
[1,-1].forEach(m=>{const X=v=>m>0?v:800-v;const d=`M${X(106)} 52V640L${X(92)} 672V750`;s+=`<path d="${d}" fill="none" stroke="${CP}" stroke-width="4" opacity=".5" filter="url(#g4)"/><path d="${d}" fill="none" stroke="${CP}" stroke-width="1.600"/>`});
// ---- Interlocking panels: black bezel, olive glass, lit copper edge ----
const HEX=[[290,102],[510,102],[592,430],[530,594],[270,594],[208,430]];
const P1=[[129,102],[278,102],[196,430],[115,430],[115,116]],P2=[[115,442],[200,442],[258,594],[129,594],[115,580]],P3=P1.map(([x,y])=>[800-x,y]),P4=P2.map(([x,y])=>[800-x,y]),P5=[[129,606],[671,606],[685,620],[685,682],[671,698],[129,698],[115,682],[115,620]];
// Linked dots, as on the lower consoles: only a faint background
const STAR=(p,l,o)=>'<g opacity="'+o+'"><path d="'+l.map(([i,j])=>"M"+p[i][0]+" "+p[i][1]+"L"+p[j][0]+" "+p[j][1]).join("")+'" stroke="'+CP+'" stroke-width="1.200"/>'+p.map(([x,y,q])=>'<circle cx="'+x+'" cy="'+y+'" r="'+q+'" fill="#c8492b"/>'+(q>5?'<circle cx="'+x+'" cy="'+y+'" r="'+(q+3.5)+'" fill="none" stroke="'+CP+'"/>':"")).join("")+"</g>";
const DECO=[STAR([[135,410,4],[160,372,7],[196,352,3],[150,318,4],[206,300,6],[232,236,4],[178,262,3]],[[0,1],[1,2],[1,3],[2,4],[4,5],[4,6]],.2),STAR([[132,580,5],[168,562,7],[214,578,4],[196,534,3],[226,556,3]],[[0,1],[1,2],[1,3],[3,4]],.4),STAR([[540,150,3],[566,186,6],[590,158,3],[592,232,4]],[[0,1],[1,2],[1,3]],.32),STAR([[560,574,6],[590,548,3],[622,566,7],[660,540,4],[668,580,3],[600,490,4],[644,478,6],[580,516,3]],[[0,1],[1,2],[2,3],[2,4],[1,7],[7,5],[5,6],[6,3]],.3)];
[P1,P2,P3,P4,P5,HEX].forEach((p,i)=>{const c=i==5,d=poly(p);
 s+='<path d="'+d+'" fill="#0a0806" stroke="#0a0806" stroke-width="9" stroke-linejoin="round"/><path d="'+d+'" fill="url(#'+(c?"hx":"gs")+')"/><path d="'+d+'" fill="url(#hc)"/><clipPath id="c'+i+'"><path d="'+d+'"/></clipPath><g clip-path="url(#c'+i+')"><path d="'+d+'" fill="none" stroke="#ff9a5e" stroke-width="12" opacity=".4" filter="url(#g4)"/>'+(DECO[i]||"")+'</g><path d="'+d+'" fill="none" stroke="'+CP+'" stroke-width="'+(c?2.6:1.7)+'" stroke-linejoin="round"/>'});
// ---- Linked dots beside the lower buttons, faint ----
s+=STAR([[42,553,6],[70,566,3],[60,592,4],[93,580,3],[95,606,5],[36,606,3],[36,652,3],[46,662,4],[95,660,3],[34,692,3]],[[0,1],[1,2],[1,3],[2,5],[3,4],[2,4],[5,6],[6,7],[4,8],[7,9]],.34)+STAR([[757,548,3],[727,561,6],[744,590,3],[707,584,4],[704,612,3],[764,604,5],[707,656,5],[734,668,3],[763,662,3]],[[0,1],[1,2],[1,3],[3,4],[2,5],[4,6],[6,7],[7,8],[5,8]],.34);
// ---- Title strip and the page-number box ----
s+='<path d="M200 644H600V667H200Z" fill="#8a2413"/><path d="M200 644V667M600 644V667" stroke="#ff7450" stroke-width="3"/><rect x="130" y="644" width="64" height="23" rx="3" fill="#1d170b" stroke="'+LM+'" stroke-width="1.5"/>';

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "banu-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const win = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await win.loadFile(tmp); win.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1000));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "banu-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp); console.log("wrote " + out); app.quit();
});
