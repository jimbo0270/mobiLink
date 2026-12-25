// Draws the picture behind the Crusader Ship page: renderer/img/crusader-panel.png, 750 x 745 (the safe area): sand-coloured
// moulded casing, the square screen, the title bar and the console tray with its striped mode guard. The readings and lamps on
// top are drawn live by renderer/crusader.js; coordinates must match it.
//   npx electron tools/make-crusader-panel.js
"use strict";
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
app.commandLine.appendSwitch("force-color-profile", "srgb"); // the picture must not take on this monitor's colours
const CR = "#d6efff", ST = "#5aa9ff", SK = "#7dbcff", f = (v) => +v.toFixed(1); let s = "";
const mir=fn=>[1,-1].forEach(m=>fn(v=>m>0?v:800-v,m));
// a plate with round corners: half widths top and bottom, y top and bottom
const plate=(a,b,y0,y1,r)=>{const k=(b-a)/(y1-y0),d=k*r;return `M${f(400-a+r)} ${y0}H${f(400+a-r)}Q${400+a} ${y0} ${f(400+a+d)} ${y0+r}L${f(400+b-d)} ${y1-r}Q${400+b} ${y1} ${f(400+b-r)} ${y1}H${f(400-b+r)}Q${400-b} ${y1} ${f(400-b+d)} ${y1-r}L${f(400-a-d)} ${y0+r}Q${400-a} ${y0} ${f(400-a+r)} ${y0}Z`};
s+=`<defs><linearGradient id="tan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#95795a"/><stop offset=".35" stop-color="#7a6248"/><stop offset="1" stop-color="#4d3d2d"/></linearGradient>
<linearGradient id="bez" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdb18a"/><stop offset=".5" stop-color="#a58a68"/><stop offset="1" stop-color="#8a7255"/></linearGradient>
<linearGradient id="gls" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1815"/><stop offset=".3" stop-color="#2f2923"/><stop offset="1" stop-color="#282119"/></linearGradient>
<linearGradient id="key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3b892"/><stop offset="1" stop-color="#a48967"/></linearGradient>
<pattern id="hz" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="#1a1612"/><rect width="11" height="22" fill="#bfae90"/></pattern>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.100 0 0 0 -.5"/></filter>
<filter id="g3" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="3"/></filter><filter id="g8" filterUnits="userSpaceOnUse" x="0" y="0" width="800" height="800"><feGaussianBlur stdDeviation="8"/></filter></defs>
<rect x="25" y="5" width="750" height="745" fill="url(#tan)"/>`;
// ---- Moulded casing: darker button bays, seams, the console under the screen ----
mir(X=>{s+=`<path d="M${X(25)} 5H${X(99)}V750H${X(25)}Z" fill="#1c160c" opacity=".3"/><path d="M${X(99)} 5V750" fill="none" stroke="#2c2414" stroke-width="2.500"/><path d="M${X(101)} 5V750" fill="none" stroke="#d9c392" stroke-width="1" opacity=".5"/>`});
s+=`<rect x="25" y="5" width="750" height="745" filter="url(#gr)" opacity=".3"/>`;
// ---- Screen: sand bezel, black lip, warm dark glass ----
s+=`<path d="${plate(296,296,50,590,24)}" fill="#0a0804" opacity=".55" filter="url(#g8)"/><path d="${plate(294,294,50,588,24)}" fill="url(#bez)" stroke="#2a2213" stroke-width="1.500"/><path d="${plate(292,292,52,586,22)}" fill="none" stroke="#efdcae" stroke-width="1.200" opacity=".6"/><path d="${plate(284,284,59,579,18)}" fill="#0b0907"/><path d="${plate(279,279,64,574,14)}" fill="url(#gls)"/>`;
s+=`<path d="M134 107H666" stroke="${ST}" stroke-width="1" opacity=".35"/>`;
// ---- Title bar between two boxes ----
s+=`<path d="M196 523H604V547H196Z" fill="#5b554c"/><path d="M196 523H604" stroke="#b5ada0"/><path d="M134 523H190V547H134Z" fill="#141210" stroke="${SK}" stroke-width="1.4"/><path d="M666 523H610V547H666Z" fill="#141210" stroke="${SK}" stroke-width="1.4"/><path d="M635 528.5l7 6.5l-7 6.5" fill="none" stroke="${CR}" stroke-width="2"/>`;
// ---- Console: a recessed tray of small push buttons with light rings, and the mode under a striped guard ----
s+=`<rect x="116" y="599" width="568" height="95" rx="12" fill="#5f4c38" stroke="#2a2213" stroke-width="1.500"/><rect x="117.500" y="600.500" width="565" height="92" rx="11" fill="none" stroke="#e2cc99" stroke-width="1" opacity=".4"/><rect x="126" y="607" width="440" height="79" rx="9" fill="#927a5c" stroke="#33291a" stroke-width="1.200"/><rect x="132" y="655" width="428" height="24" rx="8" fill="#1a1610"/>`;
s+=`<rect x="578" y="607" width="96" height="79" rx="9" fill="url(#hz)" stroke="#1a140a" stroke-width="2"/><rect x="586" y="620" width="80" height="53" rx="6" fill="#141210" stroke="${SK}" stroke-width="1.600"/>`;

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), "crusader-" + process.pid + ".html");
  fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;overflow:hidden"><svg style="display:block" width="750" height="745" viewBox="25 5 750 745">${s}</svg></body>`);
  const win = new BrowserWindow({ width: 750, height: 745, useContentSize: true, show: false, frame: false });
  await win.loadFile(tmp); win.webContents.setZoomFactor(1);
  await new Promise((r) => setTimeout(r, 1000));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 750, height: 745 });
  const out = path.join(__dirname, "..", "renderer", "img", "crusader-panel.png");
  fs.writeFileSync(out, img.resize({ width: 750, height: 745 }).toPNG()); fs.unlinkSync(tmp); console.log("wrote " + out); app.quit();
});
