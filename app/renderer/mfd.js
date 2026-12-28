/* MFD screen. Ported from the sc-mfd.html mockup: same layout and behaviour.
   Changes from the mockup:
   - Settings (themes, chords, CHORD_MS, button numbers, clock) come from config.json through the main process.
   - Telemetry arrives from the main process (window.mfd.onTelemetry) instead of a WebSocket.
   - Commands go to the main process (window.mfd.send) instead of a WebSocket.
   - Chord timing, merge, themes and button numbering live in core.js, where the tests can reach them. */
(function () {
"use strict";
var C = window.MFDCore, G = window.MFDGauge, P = window.MFDPerson, GV = window.MFDGround, D = window.MFDDeath, NV = window.MFDNav, WP = window.MFDWeapons, SY = window.MFDSystems, CS = window.MFDCrime, CT = window.MFDContract, MN = window.MFDMining, RF = window.MFDRefuel, SC = window.MFDScanning, TU = window.MFDTurret, DG = window.MFDDiagnostics, HP = window.MFDHidPad, DK = window.MFDDrake, AV = window.MFDAnvil, OG = window.MFDOrigin, AG = window.MFDAegis, RS = window.MFDRsi, MI = window.MFDMisc, KR = window.MFDKruger, AR = window.MFDArgo, GT = window.MFDGatac, OL = window.MFDOutland, AO = window.MFDAopoa, MR = window.MFDMirai, BN = window.MFDBanu, ES = window.MFDEsperia, CU = window.MFDCrusader, QM = window.MFDQuantum, U = window.MFDUnits;

// ---- State: shape the telemetry sends (partial updates are fine) ----
var S={
  // speed in m/s, heading in degrees (0 = north). type: "spaceship", "ground", "gravlev", "boat" or "" (not known).
  ship:{name:"Ship",className:"",manufacturer:"",type:"",ifcs:{},master:{},hull:100,fuel:82,qfuel:64,speed:0,heading:null,shields:{front:100,back:100,left:100,right:100}},
  // Weapons frame (renderer/weapons.js), or null while the seat has no weapon controls.
  wpn:null,
  sys:{xfrm:0,flt:1,seat:1,atc:0,gear:1,vtol:0,dock:0,lights:0,lock:0,wpn:1,shd:1,eng:1,pwr:1,cool:0,radar:1,doors:0,brake:0,cruise:0},
  // The player. locomotion: "foot", "eva", "seated" or "" (not known). See renderer/person.js for the rest.
  actor:{locomotion:"",vitals:{},env:{},limbs:null},
  // CrimeStat 0 to 5 (badge in the bottom-right corner), null = no actor frame (badge hidden).
  crime:null,shaker:0,
  // In a manned turret (the game sends the turret frame): shows the Turret page.
  inTurret:false,
  // Diagnostics page data (game.debug), null = not sent (Debug Info off in the game).
  debug:null
};
var PAGES=["Ship","Navigation","Weapons","Systems","Contract"], cur=0, live=false, linkUp=false, armed=0;
// Header prefix: Demo (simulated), Live, or No link (had live data, lost the game)
function srcText(){return live?(linkUp?"Live  ":"No link  "):"Demo  "}

// Button sets, one per display mode. All sets have the same positions, so each physical button keeps its
// gamepad index and keyboard key. MODE: "ship" (seated), "foot" (On foot, emotes) or "eva" (no buttons yet).
// Seated in a ground vehicle, MODE stays "ship" but the "ground" button set is used (see syncButtons).
var B=C.defaultButtons(), ORDER=B.ORDER, SETS={ship:B.OSB,ground:B.GROUND,mining:B.MINING,salvage:B.SALVAGE,refuel:B.OSB,scanning:B.SCANNING,turret:B.TURRET}, MODE="ship", OSB=B.OSB, ALL=[], curSet="";
function useSet(m){curSet=m;OSB=SETS[m];ALL=C.flattenButtons(ORDER,OSB);ALL.forEach(function(o,i){o.key=B.KEYS[i]})}
// Seated: ship buttons, or ground vehicle buttons when the vehicle is a ground vehicle. Called on every draw.
// Operator-mode pages (user 2026-12-20): while the seat is in one of these modes, its page is added in front of the
// normal pages and shown at once, with the mode's own button set; leaving the mode goes back to the Ship page.
// Flight, combat, quantum (and the rest for now) keep the Ship page and the ship buttons.
var BASE_PAGES=["Ship","Navigation","Weapons","Systems","Contract"], OP_PAGES={mining:"Mining",salvage:"Salvage",refuel:"Refuel",scanning:"Scanning",turret:"Turret"}, OP="";
// Which operator-mode page to show (user 2026-12-20): Turret whenever the player is in a manned turret (the game
// sends the turret frame); the others only while the seat is in that mode AND the ship is on its list in config
// "opShips" (refuel: Starfarer / Starlite; mining and salvage: the mining and salvage ships, the Hyun in both).
function opMode(){if(MODE!="ship"||isGround())return "";if(S.inTurret)return "turret";var m=S.actor.opMode;
  return m!="turret"&&OP_PAGES[m]&&(!live||C.opShipOk(m,S.ship,CFG&&CFG.opShips))?m:""} // demo: any ship, so key O previews every page
function syncOp(){var op=opMode();if(op==OP)return;
  OP=op;PAGES=op?[OP_PAGES[op]].concat(BASE_PAGES):BASE_PAGES;cur=0;if(MODE=="ship"&&!starting)toast(op?OP_PAGES[op]+" mode":"Flight mode")}
function syncButtons(){if(MODE!="ship")return;syncOp();var want=isGround()?"ground":OP||"ship";if(curSet!=want){useSet(want);if(armed){clearTimeout(armed);armed=0}buildLabels()}}
useSet("ship");

// Filled in from config.json at start-up
var CFG=null, THEMES=null, DEF=null, PAD_MAP={}, PAD_BASE=1, CLOCK_24H=false, chordInput=null, SPEED_MAX_MPH=120;

function send(cmd){if(window.mfd)window.mfd.send(cmd)}
function press(o){
  if(booting||starting||switching||dead||o.blank)return;
  if(o.next){o.flash=1;setTimeout(function(){o.flash=0;draw()},250);go(cur+1);return}
  if(o.go!==undefined){go(o.go);return}
  if(o.arm){if(!armed){armed=setTimeout(function(){armed=0;draw()},3000);draw();return}clearTimeout(armed);armed=0}
  send(o.cmd);
  if(o.k&&!live)S.sys[o.k]=S.sys[o.k]?0:1;
  if(o.mm&&!live){var mm=S.ship.master=S.ship.master||{};mm.mode=mm.mode=="nav"?"scm":"nav";mm.spooled=true;toast("Master mode: "+MM_NAME[mm.mode])}
  // Demo: the operator-mode buttons change the mode here too.
  if(!live&&(o.cmd=="op_next"||o.cmd=="op_prev"||o.cmd=="flight_mode")){var om=DEMO_OP,oi=om.indexOf(S.actor.opMode);
    S.actor.opMode=o.cmd=="flight_mode"?"flight":om[(oi+(o.cmd=="op_next"?1:om.length-1))%om.length]}
  if(!o.k){o.flash=1;setTimeout(function(){o.flash=0;draw()},250)}
  draw();
}

var toastTimer=0;
function toast(msg,warn){var el=document.getElementById("toast");el.textContent=msg;el.className="on"+(warn?" warn":"");clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className=""},1000)}
function runChord(c){
  if(c.go!==undefined)go(c.go);
  if(c.act=="boot")boot(themeFor(S.ship.manufacturer||S.ship.name));
  if(c.cmd)send(c.cmd);
  if(c.tog&&!live)S.sys[c.tog]=S.sys[c.tog]?0:1;
  toast(c.tog?c.n+(live?" toggled":(S.sys[c.tog]?" on":" off")):c.n);
  draw();
}
// All button input (keyboard and gamepad) goes through here.
function input(o){if(chordInput)chordInput.input(o)}

// ---- Manufacturer themes (from config.json) ----
function themeFor(str){return C.themeFor(THEMES,str)}
var THEME=null; // the theme in use
function setTheme(t){THEME=t;var st=document.documentElement.style;for(var k in DEF)st.setProperty("--"+k,t[k]||DEF[k]);
  // Altitude gauge colour: the theme's own "alt" if it has one, otherwise the complement of its accent (user 2026-12-19).
  st.setProperty("--cmp",t.alt||C.complement(t.acc||DEF.acc))}

// ---- Boot screen ("bootMs" in config.json, 3.5 s). Plays when the ship changes or the player sits in a ship.
// Buttons are ignored while it plays. ----
var BOOT_MS=1500, booting=false, bootTimer=0, lastKey=null, holdDraw=false, holdTimer=0;
function boot(t){
  var el=document.getElementById("boot");
  // The boot screen carries the new ship's colours itself, since the page underneath may still have the old ones.
  for(var k in DEF)el.style.setProperty("--"+k,t&&t[k]||DEF[k]);
  document.getElementById("bm").textContent=S.ship.manufacturer||t.label||"";
  document.getElementById("bs").textContent=C.shipLabel(S.ship.name);
  // A theme can set its own time ("bootMs" in its entry in config.json), otherwise the general "bootMs".
  // Straight after the start-up screen (bootLead > 0), the boot screen starts already shown, underneath the start-up
  // screen while that fades out, and runs that much longer so it is still seen for its full time.
  var lead=bootLead;bootLead=0;
  var ms=(t&&t.bootMs||BOOT_MS)+lead;el.style.setProperty("--bootms",ms+"ms");
  // Console line typed while it loads, e.g. "> link vessel://drake/cutlass-black"
  var bc=document.getElementById("bc"),line="> link "+(isGround()?"vehicle":"vessel")+"://"+slug(t&&t.id!="default"?t.id:"unknown")+"/"+slug(C.shipLabel(S.ship.name)||"vessel");
  bc.textContent=line;setTyping(bc,line.length+1,150,Math.round(ms*.35));
  clearTimeout(bootTimer);el.className="";void el.offsetWidth;el.className="on"+(lead?" nofadein":"");booting=true;
  bootTimer=setTimeout(function(){el.className="";booting=false},ms);
}
function slug(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}
// ---- Console text: lines that type themselves out (CSS animation; see .tl in style.css) ----
// Typing speed: about 7 ms a character, at most 220 ms a line.
function setTyping(x,n,delay,dur){x.style.setProperty("--n",n);x.style.setProperty("--d",delay+"ms");x.style.setProperty("--t",dur+"ms")}
function typeLines(el,lines,delay,gap){
  el.innerHTML="";var d=delay;
  lines.forEach(function(s,i){
    var last=i==lines.length-1,x=document.createElement("div"),n=s.length+(last?1:0),dur=Math.min(220,n*7);
    x.className="tl"+(last?" cur":"");x.textContent=s;setTyping(x,n,d,dur);el.appendChild(x);d+=dur+gap});
  return d; // ms until the last line is typed
}
function stopBoot(){clearTimeout(bootTimer);document.getElementById("boot").className="";booting=false}
// ---- Start-up screen (mobiLink, "startupMs" in config.json, 4 s). Plays once when the app opens; buttons are ignored while it plays.
// The ship boot screen waits until it has finished. Turn it off with "startup": false in config.json. ----
var STARTUP_MS=5000, starting=false;
// The start-up screen fades out over its last 11% (see @keyframes suio). The next screen (ship boot screen or page)
// is set up underneath when that fade begins, so the start-up screen fades straight into it.
var bootLead=0;
function startup(done,crt){
  var el=document.getElementById("startup");
  document.getElementById("sver").textContent=CFG.version||"";
  el.style.setProperty("--startms",STARTUP_MS+"ms");
  starting=true;el.className="on"+(crt?" crt":"");
  var fade=Math.round(STARTUP_MS*.11);
  setTimeout(function(){starting=false;bootLead=fade;done();bootLead=0},STARTUP_MS-fade);
  setTimeout(function(){el.className=""},STARTUP_MS);
}
// ---- Power-up (once, when the app opens; "powerUp" in config.json): console boot lines, then a bright
// line across the middle opens into the start-up screen, like an old CRT monitor switching on. ----
function powerUp(next){
  var el=document.getElementById("power");
  starting=true;el.className="on";
  var t=typeLines(document.getElementById("pt"),[
    "MICROTECH MOBILINK BIOS v"+(CFG.version||""),
    "> POST ...................... OK",
    "> DISPLAY AMPCD 800x800 ..... OK",
    "> INPUT 20 OSB + GAIN ....... OK",
    "> LOAD mobiOS KERNEL ........ OK",
    "> exec mobilink --boot"],150,70);
  setTimeout(function(){
    var line=document.getElementById("crt");
    el.className="on crt";line.className="on";next();
    setTimeout(function(){el.className="";line.className=""},600)},t+300);
}
// SHIP = the ship's entry from the spreadsheet list, with its outline: {variant, outline, manufacturer, shape:{d, box}}, or null.
var SHIP=null, shipReq=0;
function applyShip(){
  if(MODE!="ship")return;
  var key=(S.ship.manufacturer||"")+"|"+(S.ship.name||"")+"|"+(S.ship.className||"")+"|"+(S.ship.type||"");
  if(key==lastKey)return;lastKey=key;
  var t=themeFor(S.ship.manufacturer||S.ship.name);
  // Ship change with a boot screen that fades in (user 2026-12-20: no flash of the new page before it): keep the old
  // page and colours on screen, frozen, until the boot screen covers them (0.3 s), then switch underneath.
  if(S.ship.name&&S.ship.name!="Ship"&&!starting&&!bootLead){
    boot(t);holdDraw=true;clearTimeout(holdTimer);
    holdTimer=setTimeout(function(){holdDraw=false;setTheme(t);findOutline();draw()},320);return}
  holdDraw=false;clearTimeout(holdTimer);setTheme(t);
  if(S.ship.name&&S.ship.name!="Ship"&&!starting)boot(t);
  findOutline();
}
function findOutline(){
  var req=++shipReq;SHIP=null;
  if(!window.mfd||!(S.ship.name&&S.ship.name!="Ship"||S.ship.className))return;
  window.mfd.getShip(S.ship.name,S.ship.className,S.ship.type).then(function(r){
    if(req!=shipReq)return; // the ship changed while we waited
    SHIP=r;
    // No manufacturer from the game: use the spreadsheet's for the colours and the boot screen.
    if(r&&r.manufacturer&&!S.ship.manufacturer){var t=themeFor(r.manufacturer);setTheme(t);
      if(booting)boot(t); // restart it with this manufacturer's boot time (Drake has its own)
      document.getElementById("bm").textContent=r.manufacturer}
    draw();
  },function(e){console.error("[ship] "+e)});
}

// Ground vehicle: the game says so (type "ground"), or the vehicle was found in the ground vehicle list.
// Ground vehicles get the Vehicle page (side view, speedometer, compass) in place of the Ship page.
function isGround(){return S.ship.type=="ground"||!!(SHIP&&SHIP.ground)}

// ---- Demo: press M (next) or N (previous) to preview each manufacturer's colours and boot screen. The last five are ground vehicles. ----
var DEMO=[{m:"Roberts Space Industries",n:"Zeus Mk II CL"},{m:"Anvil Aerospace",n:"F7A Hornet Mk II"},{m:"Aegis Dynamics",n:"Gladius"},{m:"Drake Interplanetary",n:"Cutlass Black"},{m:"MISC",n:"Freelancer"},{m:"Origin Jumpworks",n:"400i"},{m:"Crusader Industries",n:"Mercury Star Runner"},{m:"Mirai",n:"Fury"},{m:"Argo Astronautics",n:"MOLE"},{m:"Esperia",n:"Prowler"},{m:"Consolidated Outland",n:"Mustang Alpha"},{m:"Kruger Intergalactic",n:"P-72 Archimedes"},{m:"Gatac Manufacture",n:"Syulen"},{m:"Grey's Market",n:"Shiv"},{m:"Aopoa",n:"Khartu-al"},{m:"Banu",n:"Defender"},
  {m:"Tumbril Land Systems",n:"Cyclone AA",t:"ground"},{m:"Tumbril Land Systems",n:"Nova",t:"ground"},{m:"Greycat Industrial",n:"ROC",t:"ground"},{m:"Roberts Space Industries",n:"Ursa Medivac",t:"ground"},{m:"Anvil Aerospace",n:"Ballista",t:"ground"}], demoI=0;
// Demo operator modes (Prev / Next mode buttons and key O).
var DEMO_OP=["flight","combat","mining","salvage","refuel","scanning","quantum"];
// Press F to step through Seated, On foot and EVA.
var DEMO_LOCO=["seated","foot","eva"];
function demoMode(){var a=S.actor;a.locomotion=DEMO_LOCO[(DEMO_LOCO.indexOf(a.locomotion)+1)%DEMO_LOCO.length];simulate();setMode(C.modeFor(a))}
function demoShip(d){demoI=(demoI+d+DEMO.length)%DEMO.length;S.ship.manufacturer=DEMO[demoI].m;S.ship.name=DEMO[demoI].n;S.ship.type=DEMO[demoI].t||"spaceship";applyShip();simulate();draw()} // applyShip first, so a boot screen freezes the old page before any redraw

// ---- Helpers ----
function cls(p){return p<25?"bad":p<50?"warn":""}
function bar(l,p){p=Math.max(0,Math.min(100,p));return '<div class="row"><span class="k">'+l+'</span><div class="bar '+cls(p)+'"><i style="width:'+p+'%"></i></div><span class="v">'+Math.round(p)+'%</span></div>'}
function fmt(m){return m>=1000?(m/1000).toFixed(1)+'<span class="unit">km</span>':Math.round(m)+'<span class="unit">m</span>'}
function mmss(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+("0"+s%60).slice(-2)}
// Text from the game goes into the page as HTML, so escape it.
function isNum(v){return typeof v=="number"&&isFinite(v)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}

// ---- Flight indicators: a grid of boxes at the bottom of the Ship page (user 2026-12-19: tidier than the two rows above the gauge).
// Four columns of IFCS flags (row 1: coupled, G-Safe, stability, gravity compensation; row 2: ESP, cruise, speed limiter,
// proximity assist), plus a master-mode cell spanning both rows on the right.
// Off = dim; on = green box; dashed = switched on but not working right now (e.g. G-Safe overridden by boost);
// decoupled = amber DCPL; no data = faded. The master mode blinks while it is still spooling.
function fcell(text,state,extra){return '<b class="fc i-'+state+(extra?" "+extra:"")+'">'+text+'</b>'}
var MM_SHORT={nav:"NAV",scm:"SCM",stealth:"STLH"};
function flightGrid(s){
  var f=s.ifcs||{},m=s.master||{},cp=C.indState(f.coupled);
  var mm=MM_SHORT[m.mode];
  var h='<b class="fc fmm i-'+(mm?"on":"none")+(mm&&!m.spooled?" spool":"")+'"><small>Mode</small>'+(mm||"--")+'</b>';
  h+=(cp=="off"?fcell("DCPL","warn"):fcell("CPLD",cp))+fcell("GSAFE",C.indState(f.gsafe))+fcell("STAB",C.indState(f.stability))+fcell("GCMP",C.indState(f.gravComp));
  h+=fcell("ESP",C.indState(f.esp))+fcell("CRUISE",C.indState(f.cruise))+fcell("SPDLM",C.indState(f.speedLimiter))+fcell("PROX",C.indState(f.proximity));
  return '<div class="box fbox"><div class="fgrid">'+h+'</div></div>';
}

// ---- Cockpit-style Ship pages (user 2026-12-23 on): for themes with a "cockpit" in config.json, in place of the normal
// Ship page. Only that page: Navigation, Weapons and the rest, ground vehicles and the operator modes keep their own look.
// Each is built once and then updated, so its parts can move (cockpit.js); ckPage is null while another page shows.
// To add one: a module with html() and create(el), its styles under #safe.<cls>, an entry here, "cockpit" on the theme.
// Quantum travel (quantum.js, user 2026-12-28): the button's state, and the jump screen that covers the Ship page while travelling.
var QT={p:""},JUMP=QM.createJump(),jumpPct=null,qxPage=null,STD={mod:QM.blank,cls:"qx-std"};
function trackJump(){QT=QM.phase(S.ship.qt);jumpPct=JUMP.push(S.ship.qt)}
// Landing screen (landing.js, user 2026-12-28): gear down and near the ground, the Ship page shows only the landing. A jump comes first.
var LAND=MFDLanding.createWatch(),LD={on:false},ldPage=null;
function trackLanding(){LD=LAND.push(S.ship,qtMaker(),Date.now());if(QT.p=="go")LD.on=false}
function landData(){var s=S.ship,h=AO.heading(s.heading);return {ft:LD.ft,landed:LD.landed,vs:isNum(s.vsi)?s.vsi*G.FT:null,spd:U.spd(s.speed),gear:s.gear,vtol:S.sys.vtol,hdg:h[1]?h[0]+"\u00B0 "+h[1]:""}}
function qtMaker(){return THEME&&QM.MAKERS[THEME.cockpit]?THEME.cockpit:"std"}
function drawQuantum(ck){
  var m=QM.maker(qtMaker()),st=document.getElementById("safe").style,c=QT.p=="rdy"?m.rdy:m.cal,on=!!ck&&!!QT.word&&PAGES[cur]=="Ship";
  if(QT.p=="cal"||QT.p=="rdy"){st.setProperty("--qc",c);st.setProperty("--qk",m.ink);st.setProperty("--qd",m.title?m.title[0]:c);st.setProperty("--qe",m.title?m.title[1]:c);st.setProperty("--qp",QT.pct===null?0:QT.pct/100)}
  document.getElementById("safe").classList.toggle("qt-word",on);document.getElementById("safe").classList.toggle("ld-word",!!ck&&LD.on&&!QT.word);
  document.getElementById("title").style.color=(on||QT.word&&PAGES[cur]=="Ship"&&MODE=="ship"&&!DIAG&&!isGround())&&!m.plain&&QT.p!="go"?(m.title?m.title[QT.p=="rdy"?1:0]:c):"";
}
var COCKPITS={drake:{mod:DK,cls:"dk-on"},anvil:{mod:AV,cls:"av-on"},origin:{mod:OG,cls:"og-on"},aegis:{mod:AG,cls:"ag-on"},rsi:{mod:RS,cls:"rs-on"},misc:{mod:MI,cls:"mi-on"},kruger:{mod:KR,cls:"kr-on"},argo:{mod:AR,cls:"ar-on"},gatac:{mod:GT,cls:"gt-on"},outland:{mod:OL,cls:"ol-on"},aopoa:{mod:AO,cls:"ao-on"},mirai:{mod:MR,cls:"mr-on"},banu:{mod:BN,cls:"bn-on"},esperia:{mod:ES,cls:"es-on"},crusader:{mod:CU,cls:"cu-on"}},ckPage=null,ckMod=null;
function cockpitOn(){return !DIAG&&MODE=="ship"&&!OP&&PAGES[cur]=="Ship"&&!isGround()&&THEME&&(COCKPITS[THEME.cockpit]||(QT.p=="go"||LD.on)&&STD)||null}
function drawCockpit(pg,ck){
  if(!ckPage||ckMod!=ck.mod){pg.style.gridTemplateRows="";pg.innerHTML=ck.mod.html();pg.classList.remove("qx","ld");qxPage=ldPage=null;ckPage=ck.mod.create(pg);ckMod=ck.mod}
  var s=S.ship,q=s.qt||{},qt=q.state,id=qtMaker(),go=QT.p=="go",own=id=="drake",shape=SHIP&&SHIP.shape||G.FALLBACK;
  // The jump screen comes and goes on top of the page underneath, which carries on. Drake has its own parts for it.
  if(qxPage&&(!go||qxPage.shape!=shape)){qxPage.remove();qxPage=null}
  if(ldPage&&!LD.on){ldPage.remove();ldPage=null}
  ckPage.update({ship:Object.assign({},s,{name:C.shipLabel(s.name)}),shape:SHIP&&SHIP.shape,note:!SHIP?"No outline for this ship":!SHIP.shape?"Outline file missing":"",clock:C.clockText(new Date(),CLOCK_24H),
    rates:{fuel:FUEL_RATE.fuel.rate(),qfuel:FUEL_RATE.qfuel.rate()},ind:C.indState,
    trend:function(p,r){return "\u25B2"+r.toFixed(r<10?1:0)+"%/min "+RF.dur((100-p)/r*60)}, // being refuelled: rate and time to full
    traveling:go&&own,landing:LD.on&&own?landData():null,jump:{eta:q.eta,dist:q.dist,dest:q.dest,pct:jumpPct},hideShields:G.qtHidesShields(qt,s.master&&s.master.mode),qt:function(w){return QM.layer(w,QM.maker(id).st||QM.FIXED,294,254)}});
  if(LD.on&&!own){if(!ldPage)ldPage=MFDLanding.create(pg,id);ldPage.update(landData())}
  if(go&&!own){if(!qxPage)qxPage=QM.create(pg,id,shape);qxPage.update({eta:q.eta,dist:q.dist,dest:q.dest,pct:jumpPct,qfuel:s.qfuel})}
}

// ---- Center pages (still the mockup pages; they get rebuilt around the real telemetry fields later) ----
var needleFrom=null;
var R={Ship:
// Ground vehicles: the needle sweeps from the speed shown last time (needleFrom) to the new one.
function(){if(isGround()){var gp=GV.page(S.ship,SHIP,SPEED_MAX_MPH,needleFrom);needleFrom=S.ship.speed;return {sub:C.shipLabel(S.ship.name),g:gp.g,html:gp.html}}
 var s=S.ship,h=s.shields||{},hull=isNum(s.hull)?Math.max(0,Math.min(100,s.hull)):null;
 var anyFace=G.hasFace(s.shields);
 var faces=[["F","front"],["R","right"],["B","back"],["L","left"]].map(function(f){var v=h[f[1]];
   if(anyFace&&!isNum(v))return ""; // the ship has no shield on this side
   return '<div class="srow"><span>'+f[0]+'</span><b class="gv g-'+(isNum(v)?G.level(v):"none")+'">'+(isNum(v)?Math.round(v):"--")+'</b></div>'}).join("");
 var note=!SHIP?"No outline for this ship":!SHIP.shape?"Outline file missing":"";
 // G-meter box between the hull gauge and the fuel box (user 2026-12-20), while the game sends a G-meter.
 // The column's rows follow the boxes present, and the altitude gauge spans them all.
 var gm=s.g&&isNum(s.g.current)?'<div class="box gmbox">'+G.gBar(s.g)+'</div>':"",nRows=gm?3:2;
 // Boost gauge: a strip across the top, above the hull gauge; only while boost is in use (G.boostShown).
 var bst=G.boostShown(s.boost)?'<div class="box bstbox">'+G.boostBar(s.boost)+'</div>':"";
 // Being refuelled (user 2026-12-20): while a tank is clearly filling, its fill rate and time to full replace the Speed row.
 var fill=RF.fillRow("Fill H\u2082",s.fuel,FUEL_RATE.fuel.rate())+RF.fillRow("Fill QT",s.qfuel,FUEL_RATE.qfuel.rate());
 return {sub:C.shipLabel(s.name),g:(bst?"auto ":"")+"1fr auto",html:bst+
 (isNum(s.altitude)?'<div class="sp-main has-alt'+(bst?" tight":"")+'" style="grid-template-rows:1fr'+" auto".repeat(nRows-1)+';--alt-rows:span '+nRows+'">':'<div class="sp-main'+(bst?" tight":"")+'" style="grid-template-rows:1fr'+" auto".repeat(nRows-1)+'">')+'<div class="box gbox"><div class="gauge">'+G.svg({shape:SHIP&&SHIP.shape,hull:hull,shields:s.shields,id:"hullclip",qt:s.qt&&s.qt.state,master:s.master&&s.master.mode,gear:s.gear,now:Date.now()})+
 '<div class="gside"><div class="gk">Hull</div><div class="big gv g-'+(hull===null?"none":G.level(hull))+'">'+(hull===null?"--":Math.round(hull)+'<span class="unit">%</span>')+'</div>'+
 (hull===null?'<div class="gnote">No hull data</div>':'')+(note?'<div class="gnote">'+note+'</div>':'')+
 '<div class="gk">Shields</div><div class="sgrid">'+faces+'</div></div></div></div>'+gm+
 '<div class="box'+(fill?" rf-filling":"")+'">'+bar("Fuel",s.fuel)+bar("Quantum",s.qfuel)+(fill||'<div class="row"><span class="k">Speed</span><span class="big m">'+Math.round(U.spd(s.speed))+'<span class="unit">'+U.mph()+'</span></span></div>')+'</div>'+
 // Altitude gauge: its own column on the right, the height of both boxes; only while the game sends altitude (near a planet).
 (isNum(s.altitude)?'<div class="box altbox">'+G.altTape(s.altitude,s.radarAlt,s.vsi,s.density)+'</div>':"")+'</div>'+
 flightGrid(s)}},
// Navigation: built from live data by nav.js (quantum drive, flight, location).
Navigation:function(){return NV.page(S.ship,S.sys,S.actor)},
// Weapons and Systems: built from live data by weapons.js and systems.js.
Weapons:function(){return WP.page(S.wpn,S.sys,S.ship)},
Systems:function(){return SY.page(S.ship,S.actor)},
// Contract: the tracked contract and the wallet (contract.js).
Contract:function(){return CT.page(S.actor.contract,S.actor.uec,Date.now())},
// Mining (operator mode): station keeping, hull, G-meter, fuel and lamps (mining.js).
Mining:function(){return MN.page(S.ship,{gBar:G.gBar,lamp:SY.lamp},"mining")},
Salvage:function(){return MN.page(S.ship,{gBar:G.gBar,lamp:SY.lamp},"salvage")},
// Refuel (operator mode): both tanks with fill / drain rate, station keeping, hull and lamps (refuel.js). Ship buttons.
Refuel:function(){return RF.page(S.ship,{fuel:FUEL_RATE.fuel.rate(),qfuel:FUEL_RATE.qfuel.rate()},{lamp:SY.lamp})},
// Scanning (operator mode): sensors, threats, flight and vessel status (scanning.js). Own button set.
// Turret (operator mode): turret guns, settings, shield ring round the hull %, HIT / MISL / SHLD, countermeasures (turret.js).
Turret:function(){return TU.page(S.ship,S.wpn,{nv:S.sys.nv==null?null:!!S.sys.nv},{groups:WP.groups,lamp:SY.lamp})},
Scanning:function(){return SC.page(S.ship,S.sys,S.wpn,{lamp:SY.lamp},Date.now())}
};

// ---- Display mode: chosen from S.actor.locomotion after the start-up screen ----
// On foot and EVA use the default theme and no boot screen. Sitting back in a ship plays its boot screen again.
// Running heartbeat phase for the On-foot figure, so its animations carry on smoothly when the page is redrawn.
var beat=P.createBeat();
// Mode changes fade out to a console line, swap the page underneath, then fade back in. now=true swaps at once.
var switching=false, pendMode=null;
var XFER={ship:["> mobilink profile --load SEATED","  vehicle interface ......... OK"],
  foot:["> mobilink profile --load ON_FOOT","  personal monitoring ....... OK"],
  eva:["> mobilink profile --load EVA","  suit life support ......... OK"]};
function setMode(m,now){
  if(now){applyMode(m);return}
  if(m==(pendMode||MODE))return;
  pendMode=m;
  if(!switching)xfer(); // a change during a running transition is picked up when it swaps
}
function xfer(){
  var el=document.getElementById("xfer");
  switching=true;typeLines(document.getElementById("xt"),XFER[pendMode]||XFER.ship,240,60);
  el.className="";void el.offsetWidth;el.className="on";
  setTimeout(function(){
    var m=pendMode;pendMode=null;applyMode(m);el.className="on out";
    setTimeout(function(){el.className="";switching=false;if(pendMode&&pendMode!=MODE)xfer();else pendMode=null},320);
  },900);
}
function applyMode(m){
  if(m==MODE)return;
  MODE=m;useSet(m);if(armed){clearTimeout(armed);armed=0}
  buildLabels();
  if(m=="ship"){lastKey=null;applyShip()}
  else{stopBoot();setTheme(DEF);lastKey=null}
  draw();
}
function personPage(){
  // On foot: the mobiLink page brings its own header and footer (#c.brand hides the usual one).
  var o={beat:beat.at(S.actor.vitals.heartRate,Date.now()),now:Date.now(),link:linkText(),version:CFG.version};
  if(MODE=="foot")return {html:P.footPage(S.actor,o)};
  return {html:P.evaPage(S.actor,o)};
}

// ---- Button labels ----
var TRI={up:'<svg viewBox="0 0 22 20" width="28" height="25"><path d="M11 1L21 19H1Z" fill="currentColor"/></svg>',dn:'<svg viewBox="0 0 22 20" width="28" height="25"><path d="M11 19L21 1H1Z" fill="currentColor"/></svg>'};
function buildLabels(){
  ORDER.forEach(function(e){var h="";OSB[e].forEach(function(o,i){h+='<div class="o" id="o_'+e+i+'"><i>'+(o.g?TRI[o.g]:esc(o.l))+'</i></div>'});
    // Mining: LASER call-out between the laser power arrows at the top of the right edge.
    if(e=="R"&&MODE=="ship"&&curSet=="mining")h+='<div class="co co-lsr" style="top:calc(var(--st) + var(--rh)*1)"><i>Laser</i></div>';
    // Salvage: SPACING call-out between the beam spacing arrows.
    if(e=="R"&&MODE=="ship"&&curSet=="salvage")h+='<div class="co co-lsr co-sp" style="top:calc(var(--st) + var(--rh)*1)"><i>Spacing</i></div>';
    // Scanning: FOCUS call-out between the scan focus arrows (right edge, third and fourth buttons).
    if(e=="R"&&MODE=="ship"&&curSet=="scanning")h+='<div class="co co-lsr co-sp" style="top:calc(var(--st) + var(--rh)*3)"><i>Focus</i></div>';
    if(e=="L"&&MODE=="ship")h+='<div class="co" id="co_wpn" style="top:calc(var(--st) + var(--rh)*1)"><i>Wpn</i></div><div class="co" id="co_eng" style="top:calc(var(--st) + var(--rh)*3)"><i>Eng</i></div><div class="co" id="co_shd" style="top:calc((var(--st) + var(--rh)*4.5 + var(--gy))/2)"><i>Shld</i></div>';
    document.getElementById(e).innerHTML=h});
}
// ---- Death screen (death.js, #death): from the death event until respawn. Buttons are ignored meanwhile. ----
// The markup is rebuilt each time so its animations start from 0; the Echo transfer percent is counted here.
var dead=false,deadAt=0,deadTimer=0;
function setDead(on){
  on=!!on;if(on==dead)return;dead=on;
  var el=document.getElementById("death");clearInterval(deadTimer);
  if(on){
    el.innerHTML=D.html({link:linkText(),version:CFG.version});el.className="";void el.offsetWidth;el.className="on";deadAt=Date.now();
    var pct=el.querySelector(".dx-pct"),bar=el.querySelector(".dx-track i");
    deadTimer=setInterval(function(){var p=D.percentAt(Date.now()-deadAt);pct.textContent=p+"%";bar.style.width=p+"%";if(p>=100)clearInterval(deadTimer)},50);
  }else{el.className="on out";setTimeout(function(){if(!dead){el.className="";el.innerHTML=""}},500)}
}
// Master mode button (o.mm): its label is the current mode; a change of mode shows a short message.
var MM_LABEL={nav:"NAV",scm:"SCM",stealth:"STLH"},MM_NAME={nav:"NAV",scm:"SCM",stealth:"Stealth"};
function mmLabel(){var m=S.ship.master&&S.ship.master.mode;return "MM: "+(MM_LABEL[m]||"--")}
// CrimeStat badge, bottom-right corner on every page; rebuilt only when the level changes.
var crimeShown;
function drawCrime(){var l=CS.level(S.crime);if(l===crimeShown)return;crimeShown=l;var el=document.getElementById("crime");el.innerHTML=CS.badge(l);el.className=l===null?"":"on"}
// Crew role tag between the clock and Gear (user 2026-12-20): Pilot / Gunner / Crew, only while seated with ship pages.
var CREW_TEXT={pilot:"Pilot",gunner:"Gunner",crew:"Crew"};
function drawCrew(){var r=MODE=="ship"&&S.actor.locomotion=="seated"&&CREW_TEXT[S.actor.crewRole]||"",el=document.getElementById("crew");
  if(el.textContent!==r)el.textContent=r;el.className=r?"on":""}
function draw(){
  if(holdDraw)return; // the boot screen is fading in over the old ship's page (applyShip)
  syncButtons();drawCrime();drawCrew();trackJump();trackLanding();
  ORDER.forEach(function(e){OSB[e].forEach(function(o,i){
    var d=document.getElementById("o_"+e+i),c="o";
    if(o.go!==undefined)c+=o.go==cur?" on":"";
    else if(o.arm)c+=armed?" arm":" danger";
    else if(o.k=="qdrive"&&(QT.p=="cal"||QT.p=="rdy"))c+=" qb qb-"+QT.p;
    else if(o.k)c+=S.sys[o.k]?" on":"";
    else if(o.flash)c+=" on";
    d.className=c;if(!o.g)d.firstChild.textContent=(o.arm&&armed)?"Confirm":o.mm?mmLabel():o.l;
  })});
  var pg=document.getElementById("page");
  // On foot and EVA: the mobiLink page brings its own header and footer (#c.brand hides the shared ones).
  document.getElementById("c").className=DIAG?"":MODE=="eva"?"brand full":MODE!="ship"?"brand":"";
  // EVA has no buttons: hide the labels and let the page fill the screen.
  document.getElementById("safe").classList.toggle("nolab",MODE=="eva");
  // Mining mode: industrial look (yellow and steel, hazard stripes) across the whole screen (user 2026-12-20).
  var sf=document.getElementById("safe").classList;sf.toggle("op-ind",MODE=="ship"&&!!OP);
  sf.toggle("op-mining",MODE=="ship"&&OP=="mining");sf.toggle("op-salvage",MODE=="ship"&&OP=="salvage");sf.toggle("op-refuel",MODE=="ship"&&OP=="refuel");sf.toggle("op-scanning",MODE=="ship"&&OP=="scanning");sf.toggle("op-turret",MODE=="ship"&&OP=="turret");
  // Intoxicated (user 2026-12-20): the whole screen goes blurry, more with each level (1 mild, 2 intoxicated, 3 overdosed),
  // hard to read but never unreadable. Every screen, seated or not, since it is the player who is intoxicated.
  var ix=S.actor&&S.actor.vitals&&S.actor.vitals.intox;ix=typeof ix=="number"?Math.max(0,Math.min(3,Math.round(ix))):0;
  for(var il=1;il<=3;il++)sf.toggle("intox-"+il,ix==il);
  var ck=cockpitOn();for(var ci in COCKPITS)sf.toggle(COCKPITS[ci].cls,ck==COCKPITS[ci]);sf.toggle("qx-std",ck==STD);if(!ck){ckPage=qxPage=ldPage=null;pg.classList.remove("qx","ld")}drawQuantum(ck);
  if(DIAG){var dg=DG.page(S.debug);setText("pgn","");setText("title","Diagnostics");setText("sub",dg.sub);
    var dl=linkText();setText("flink","Diagnostics \u2014 "+dl);document.getElementById("fdot").className="ml-dot ml-"+(dl=="Live"?"ok":dl=="Demo"?"warn":"bad");
    setText("fver","mobiLink OS v"+(CFG.version||""));pg.style.gridTemplateRows=dg.g;pg.innerHTML=dg.html;return}
  if(MODE!="ship"){var q=personPage();
    // Keep the same anatomy picture element across redraws, so it never has to load again (no flicker).
    var keep=pg.querySelector(".an-img");pg.style.gridTemplateRows="1fr";pg.innerHTML=q.html;
    var fresh=pg.querySelector(".an-img");if(keep&&fresh)fresh.replaceWith(keep);return}
  ["wpn","eng","shd"].forEach(function(k){document.getElementById("co_"+k).className="co"+(S.sys[k]?" on":"")});
  var r=R[PAGES[cur]],g=PAGES[cur]=="Ship"&&isGround();r=ck?{sub:C.shipLabel(S.ship.name)}:r();
  // Header: page title in the theme colour, the ship's name under it. Footer: link state and mobiLink OS version.
  setText("title",g?"Vehicle status":PAGES[cur]=="Ship"?QT.word||(LD.on?LD.landed?"Landed":"Landing":"Vessel status"):PAGES[cur]);
  setText("sub",r.sub||"");
  // Page number (user 2026-12-20): "2/6", so it is clear how many Menu presses are left before the first page again.
  setText("pgn",PAGES.length>1?(cur+1)+"/"+PAGES.length:"");
  var link=linkText();
  setText("flink",(g?"Vehicle":"Vessel")+" telemetry \u2014 "+link);
  document.getElementById("fdot").className="ml-dot ml-"+(link=="Live"?"ok":link=="Demo"?"warn":"bad");
  setText("fver","mobiLink OS v"+(CFG.version||""));
  if(ck)drawCockpit(pg,ck);else{pg.style.gridTemplateRows=r.g;pg.innerHTML=r.html}
}
function setText(id,t){var el=document.getElementById(id);if(el.textContent!==t)el.textContent=t}
// Footer link word, with the reason when the link is down: "No link · Wrong passphrase".
var linkWhy="", WHY={unreachable:"Game not reachable",passphrase:"Wrong passphrase",nopass:"No passphrase",locked:"Passphrase locked"};
function linkText(){return live?(linkUp?"Live":"No link"+(WHY[linkWhy]?" · "+WHY[linkWhy]:"")):"Demo"}
function go(i){cur=(i+PAGES.length)%PAGES.length;draw()}

// Extra AMPCD buttons with no label on screen (corner rockers, CONT, GAIN down): "pad.extra" in config.json maps a
// button number from the AMPCD map to a command, e.g. {"21": "lights"} (user 2026-12-20: upper-left rocker up =
// headlights). They work on every page. Any other button with no job is logged, to find its number.
function extraButton(n){
  var cmd=CFG.pad.extra&&CFG.pad.extra[n];
  if(!cmd){console.log("[pad] AMPCD button "+n+" has no MFD function (add it to pad.extra in config.json to give it one)");return}
  if(booting||starting||switching||dead)return;
  // "mfd:..." commands work on the MFD itself and send nothing to the game.
  if(cmd=="mfd:diagnostics"){DIAG=!DIAG;draw();return}
  if(cmd=="mfd:units"){setUnits(!U.metric(),true);return}
  send(cmd);
}
// Units (user 2026-12-28): AMPCD button 23 switches imperial / metric on every page (units.js); remembered between runs.
function setUnits(m,say){U.set(m);try{localStorage.setItem("units",m?"metric":"imperial")}catch(e){}
  ckPage=null;needleFrom=null;if(say){toast("Units: "+(m?"metric":"imperial"));draw()}} // the cockpit page is built again, with the new unit names
// Diagnostics page (user 2026-12-20): opened and closed with a spare AMPCD button (pad.extra "mfd:diagnostics"; demo key G),
// over whatever screen is showing (seated, on foot, EVA). Not part of the Menu cycle.
var DIAG=false;
// ---- AMPCD buttons ----
// One AMPCD button pressed; n is its number in the user's button map (1-28).
function padButton(n){var o=ALL[PAD_MAP[n-PAD_BASE]];if(o)input(o);else extraButton(n)}
// Read straight from the device (WebHID, renderer/hidpad.js) when possible: the Gamepad API shows only 4 controllers,
// and with vJoy and HidHide the AMPCD fell out of them (2026-12-21). While the direct read works, the Gamepad API's
// copy of the AMPCD is ignored, so a press never counts twice. Main grants WebHID access to the AMPCD only.
var hidOpen=0,hidHeld={},hidSeen=new WeakSet();
function hidAttach(dev){
  if(!dev||dev.opened||hidSeen.has(dev)||!C.padMatches(dev.productName||"",CFG.pad.device)||!HP.hasButtons(dev.collections))return;
  hidSeen.add(dev);
  var lay=HP.layout(dev.collections),key=dev.productName+":"+dev.productId;
  dev.open().then(function(){
    hidOpen++;console.log("[pad] Reading "+dev.productName+" directly (WebHID)");
    dev.addEventListener("inputreport",function(e){
      var f=lay[e.reportId];if(!f)return;
      var now=HP.pressed(f,new Uint8Array(e.data.buffer,e.data.byteOffset,e.data.byteLength)),hk=key+":"+e.reportId;
      HP.newlyPressed(hidHeld[hk],now).forEach(function(n){
        if(CFG.padDebug){document.getElementById("sub").textContent="Map button "+n;console.log("[pad] "+dev.productName+" (WebHID): map button "+n+(document.hasFocus()?"  [MFD has focus]":"  [another window has focus]"))}
        padButton(n)});
      hidHeld[hk]=now});
  }).catch(function(e){hidSeen.delete(dev);console.warn("[pad] Could not open "+dev.productName+" directly ("+e.message+"); using the Gamepad API")});
}
function hidStart(){
  if(!navigator.hid){console.warn("[pad] WebHID not available; using the Gamepad API");return}
  navigator.hid.addEventListener("connect",function(e){hidAttach(e.device)});
  navigator.hid.addEventListener("disconnect",function(e){if(C.padMatches(e.device.productName||"",CFG.pad.device)&&hidOpen>0){hidOpen--;hidHeld={};console.log("[pad] "+e.device.productName+" disconnected")}});
  var find=function(){return navigator.hid.getDevices().then(function(ds){ds.forEach(hidAttach);return ds.length})};
  find().then(function(n){
    // getDevices only lists devices already allowed. If the AMPCD isn't open yet, ask main to request it: Chromium only
    // allows requestDevice during a click or key press, which main can stand in for. Main picks the AMPCD; no dialog appears.
    setTimeout(function(){if(!hidOpen&&window.mfd.hidRequest)window.mfd.hidRequest()},300)});
}
// Called by main (as a user gesture) after mfd.hidRequest().
window.mfdHidRequest=function(){if(!navigator.hid||hidOpen||!CFG)return;
  navigator.hid.requestDevice({filters:[]}).then(function(ds){if(!ds.length)console.warn("[pad] No AMPCD found through WebHID; using the Gamepad API");ds.forEach(hidAttach)})
    .catch(function(e){console.warn("[pad] WebHID: "+e.message+"; using the Gamepad API")})};
// Gamepad API: the fallback for the AMPCD, and the only path when WebHID can't open it.
var held={};
function poll(){
  var pads=navigator.getGamepads?navigator.getGamepads():[];
  for(var p=0;p<pads.length;p++){var g=pads[p];if(!g)continue;
    // Only the AMPCD drives the MFD ("pad.device" in config.json); other controllers (stick, throttle) are ignored.
    var mine=C.padMatches(g.id,CFG.pad.device)&&!hidOpen;
    for(var b=0;b<g.buttons.length;b++){var k=p+"_"+b,d=g.buttons[b].pressed;
      if(d&&!held[k]){
        if(CFG.padDebug){var msg="Index "+b+" = map button "+(b+PAD_BASE);
          if(mine)document.getElementById("sub").textContent=msg;
          console.log("[pad] "+g.id+": "+msg+(mine?"":hidOpen?" (ignored: read directly instead)":" (ignored: not the AMPCD)")+(document.hasFocus()?"  [MFD has focus]":"  [another window has focus]"))}
        if(mine)padButton(b+PAD_BASE)}
      held[k]=d}}
  requestAnimationFrame(poll);
}

// ---- Hit and missile alerts (core.js decides, this draws) ----
// Hit: one red flash of the edges when damage arrives (stronger for a major hit).
// Missile: amber edges with bands moving inward, for as long as the MISL annunciator is lit (faster when major).
var alertPrev=null, hitTimer=0;
function hitFlash(level){
  var el=document.getElementById("hit");
  el.className="";void el.offsetWidth;el.className="on"+(level>1?" major":"");
  clearTimeout(hitTimer);hitTimer=setTimeout(function(){el.className=""},level>1?1300:900);
}
function setMissile(level){var el=document.getElementById("msl"),c=level?"on"+(level>1?" major":""):"";if(el.className!=c)el.className=c}
// Radiation: magenta edges with bands moving outward, while the player is in radiation (any mode; person.js decides the level).
function setRadiation(level){var el=document.getElementById("rad"),c=level?"on"+(level>1?" major":""):"";if(el.className!=c)el.className=c}
// Stick shaker: shake the screen a little while the game's stick shaker is on (S.shaker 0-1; below 0.05 = off).
// Not while starting up, dead or off the ship pages.
function setShaker(v){var sf=document.getElementById("safe"),on=!starting&&!dead&&MODE=="ship"&&typeof v=="number"&&v>0.05;
  sf.classList.toggle("shake",on);if(on)sf.style.setProperty("--shk",(1.5+2.5*Math.min(1,v)).toFixed(2)+"px")}
function radLevel(){return dead?0:P.radAlert(S.actor&&S.actor.env)}
function checkAlerts(){
  var cur=C.alertInputs(S);
  // Ship annunciators only count while seated; on foot the last ship's lamps may still be in the state.
  if(MODE!="ship"){cur.hit=0;cur.misl=0;cur.shipHealth=null}
  var ch=C.alertChanges(alertPrev,cur);alertPrev=cur;
  if(starting){setRadiation(0);return setMissile(0)}
  if(ch.hit)hitFlash(ch.hit);
  setMissile(ch.missile);
  setRadiation(radLevel());
  setShaker(S.shaker);
}
// Demo: H = hit, Shift+H = major hit, K = missile off / minor / major, J = radiation off / minor / major
var demoMsl=0,demoRad=0,DEMO_RAD=[0,0.35,2.5];

// ---- Live data from the main process ----
window.updateTelemetry=function(d){
  var mm0=S.ship.master&&S.ship.master.mode;
  live=true;linkUp=true;C.merge(S,d);if(d.ship)trackFuel();
  if(d.dead!==undefined)setDead(d.dead);
  var mm1=S.ship.master&&S.ship.master.mode;
  if(MODE=="ship"&&!booting&&mm0&&mm1&&mm1!=mm0)toast("Master mode: "+(MM_NAME[mm1]||mm1));
  if(!starting)setMode(C.modeFor(S.actor));
  applyShip();checkAlerts();draw()};

// Fuel rates for the Refuel page, tracked all the time so the rate is ready when the mode starts.
var FUEL_RATE={fuel:RF.createRate(),qfuel:RF.createRate()};
function trackFuel(){var t=Date.now();FUEL_RATE.fuel.push(t,S.ship.fuel);FUEL_RATE.qfuel.push(t,S.ship.qfuel)}
// ---- Simulated data while nothing live is connected ----
// Demo hooks for tools/video.js (demo mode only): jump straight to a ship, quantum state or point in the demo cycle,
// so the video doesn't flash through the steps in between (user 2026-12-20).
window.mfdDemo={
  units:function(u){setUnits(u=="metric",true)},
  ship:function(name){if(live)return;for(var i=0;i<DEMO.length;i++)if(DEMO[i].n==name){demoI=i;demoShip(0);return true}return false},
  qt:function(state){if(live)return;S.ship.qt={state:state};simulate()},
  time:function(sec){if(live)return;t0=Date.now()-sec*1000;simulate()}};
var t0=Date.now(), demoFill=0, demoIntox=0; // demoIntox: 0 to 3 (key I) // demoFill: time (s) the demo refuel started (key U), 0 = off
function simulate(){
  if(live)return;var t=(Date.now()-t0)/1000;
  // Ground vehicles drive at up to about 65 mph; ships fly at 120 to 240 m/s. Heading swings slowly through the compass.
  S.ship.speed=isGround()?Math.max(0,15+14*Math.sin(t/5)):180+60*Math.sin(t/4);S.ship.heading=(t*5+40*Math.sin(t/7)+360)%360;S.ship.hull=100-(t%60)*1.6;S.ship.fuel=demoFill?Math.min(100,30+(t-demoFill)*0.15):82-(t%90)/4;
  // Altitude, every minute: 24 s down from 20 km, a 20 s landing from about 3,000 ft (with the gear down the landing screen comes up),
  // 8 s on the ground, then 8 s in space with no altitude (the gauge goes away).
  var ap=t%60,k;S.ship.landed=ap>=44&&ap<52;if(ap<24){k=1-ap/24;S.ship.altitude=18940*k*k+1060;S.ship.radarAlt=S.ship.altitude*0.85;S.ship.vsi=-1578*k}
  else if(ap<52){k=Math.max(0,1-(ap-24)/20);S.ship.altitude=1035*k*k+25;S.ship.radarAlt=1035*k*k;S.ship.vsi=-103.5*k;if(!isGround())S.ship.speed=60*k}else{S.ship.altitude=null;S.ship.radarAlt=0;S.ship.vsi=0}
  S.ship.shields={front:55+45*Math.sin(t/3),back:50+50*Math.sin(t/7),left:70+25*Math.cos(t/5),right:30+15*Math.cos(t/4)};
  // Flight indicators: decoupled for 8 s every 40 s, G-Safe overridden by boost 2 s in 10, master mode NAV/SCM every 20 s (spooling 2.5 s).
  // A new object for each indicator: live data is merged into these, so a shared one would tie the lamps together.
  var on=function(){return {enabled:true,active:true}};
  S.ship.ifcs={coupled:{enabled:t%40<32,active:t%40<32},gsafe:{enabled:true,active:t%10>=2},stability:on(),gravComp:{enabled:t%60<45,active:t%60<45},
    esp:on(),cruise:{enabled:t%30>=20,active:t%30>=20},speedLimiter:on(),proximity:{enabled:true,active:t%16<8}};
  // Boost: 4.5 s burn every 20 s that nearly empties the reserves (critical below 12%), then they refill.
  // G-meter: about 1 G, pulling up to 8 G for 3 s in every 15 (peak kept until a reset).
  var gc=t%15,gl=gc<3?1+7*Math.sin(gc/3*Math.PI):1+0.3*Math.sin(t);S.ship.g={current:gl,peak:Math.max((S.ship.g&&S.ship.g.peak)||1,gl)};
  S.ship.density=S.ship.altitude==null?null:1.2*Math.exp(-S.ship.altitude/8500);
  // Contract, crew role and wallet.
  S.actor.crewRole="pilot";if(!S.actor.opMode)S.actor.opMode="flight";S.actor.uec=1284650;
  if(!S.actor.contract)S.actor.contract={id:"",title:"Delivery: Covalex Shipping Hub to Lorville",giver:"Covalex Independent Contractors",done:0,total:4,endsAt:Date.now()+47*60000};
  S.actor.contract.done=Math.floor(t/30)%5;S.actor.contract.objective=["Collect 3 boxes at Covalex Shipping Hub","Deliver 1/3 boxes to Lorville","Deliver 2/3 boxes to Lorville","Deliver 3/3 boxes to Lorville",""][S.actor.contract.done];
  if(S.crime===null)S.crime=0;
  S.ship.gear=S.sys.gear?"deployed":"retracted"; // demo: the gear mark follows the Gear button
  // Diagnostics: a busy server every minute (20 s), otherwise healthy figures.
  var busy=t%60>=40;S.debug={fps:58+6*Math.sin(t/3),frameMs:1000/(58+6*Math.sin(t/3)),mainMs:12.5,renderMs:9.8,gpuMs:14.6,vramUsed:9850,vramBudget:12000,
    ping:38+8*Math.sin(t/5),loss:busy?0.6:0,kbpsIn:820,kbpsOut:96,serverFps:busy?5:24,serverMinMs:busy?150:30,serverMaxMs:busy?420:62,hitches:busy?7:0,shard:"USE1B-005",universeMs:Date.now()+930*365.25*864e5};
  // Refuel demo: the quantum tank fills at about 6 %/min while in refuel mode.
  if(S.actor.opMode=="refuel")S.ship.qfuel=Math.min(100,40+(t%240)/10);
  trackFuel(); // demo: clean record (L steps 0 to 5)
  var bc=t%20,bon=bc<4.5,res=bon?100-21*bc:Math.min(100,5.5+(bc-4.5)*8);
  S.ship.boost={engaged:bon,output:bon?90+10*Math.sin(t*3):0,reserves:res,critical:res<12};
  S.ship.master={mode:Math.floor(t/20)%2?"nav":"scm",spooled:t%20>=2.5};
  // Navigation: quantum figures follow the state set with the Q key; a fixed location.
  var qs=(S.ship.qt&&S.ship.qt.state)||"",tr=qs=="traveling",al=qs=="aligning";
  S.sys.qdrive=tr||al?1:0;
  S.ship.qt={state:qs,spool:tr?1:al?Math.min(1,(t%12)/6):0,calibration:tr?1:al?Math.min(1,(t%12)/8):0,dest:tr||al?"Everus Harbor":null,eta:tr?Math.max(0,95-(t%95)):null,dist:tr?Math.max(0,(95-(t%95))*2.1e8):null};
  S.actor.location={path:["Stanton System","Stanton","Hurston","Lorville"],jurisdiction:"Hurston Dynamics",armistice:t%60<10};
  // Weapons, as the game sends them (internal item names): the repeaters are not ready for 3 s in every 10.
  var rdy=t%10>=3;
  S.wpn={preset:"",presetIndex:0,weapons:[{name:"AMRS_LaserCannon_S4_902136619805",powered:true,ready:true,inPreset:true},{name:"AMRS_LaserCannon_S4_902136619947",powered:true,ready:true,inPreset:true},
    {name:"KLWE_LaserRepeater_S2_902051080777",powered:true,ready:rdy,inPreset:true},{name:"KLWE_LaserRepeater_S2_902051080779",powered:true,ready:rdy,inPreset:true},
    {name:"GATS_BallisticGatling_S2_902049961991",powered:false,ready:false,inPreset:false}],
    cm:{decoy:25-Math.floor(t/20)%26,noise:10},settings:{gimbalsLocked:true,staggered:!!S.sys.stgr,precision:false,lagPips:true,singlePip:false,fadingPips:false}};
  // Turret demo: a gunner seat with two gatlings and two repeaters (the repeaters charging 3 s in every 10).
  S.inTurret=S.actor.opMode=="turret";
  if(S.actor.opMode=="turret"){S.actor.crewRole="gunner";if(S.sys.gimbal==null)S.sys.gimbal=1;S.wpn.settings.gimbalsLocked=!!S.sys.gimbal;S.wpn.settings.lagPips=!!S.sys.lag;S.wpn.weapons=[{name:"BEHR_BallisticGatling_S3_1",powered:true,ready:true,inPreset:true},{name:"BEHR_BallisticGatling_S3_2",powered:true,ready:true,inPreset:true},{name:"KLWE_LaserRepeater_S3_1",powered:true,ready:t%10>=3,inPreset:true},{name:"KLWE_LaserRepeater_S3_2",powered:true,ready:t%10>=3,inPreset:true}]}
  // Mining: hold position on a rock, slow drift.
  if(S.actor.opMode=="mining"||S.actor.opMode=="salvage"||S.actor.opMode=="refuel"){S.ship.speed=Math.abs(0.8*Math.sin(t/3));S.ship.vsi=0.3*Math.sin(t/4);S.ship.radarAlt=38+6*Math.sin(t/5)}
  // Power and annunciators: coolers off; the SHLD lamp minor while the rear shield is low, PROX flashing 8 s in 16.
  S.ship.power={powerplants:true,engines:true,weapons:true,shield_generators:true,shield_emitters:true,coolers:false,life_support:true,gravity_generators:true,sensors:true};
  S.ship.ann={pwr:"nominal",wpn:"nominal",thr:"nominal",shld:S.ship.shields.back<25?"minor_on":"nominal",cool:"off",qdrv:"nominal",radr:"nominal",prox:t%16<8?"minor_flashing":"nominal",hit:"nominal",misl:"nominal"};
  var a=S.actor,eva=a.locomotion=="eva";
  a.vitals={health:87-10*Math.max(0,Math.sin(t/9)),oxygen:eva?100-(t%900)/9:94+3*Math.sin(t/6),nutrition:76-(t%300)/30,hydration:42+6*Math.sin(t/20),
    heartRate:(eva?86:78)+6*Math.sin(t/3),gravity:eva?0:0.8,pressure:eva?0:0.92,bodyTemp:37,intox:demoIntox};
  // On foot the air alternates every 20 s between breathable and not, to show the warning.
  a.env=eva?{temp:-120,radiation:DEMO_RAD[demoRad],breathable:false}:{temp:-24,radiation:DEMO_RAD[demoRad],breathable:Math.floor(t/20)%2==0};
  if(!starting)setRadiation(radLevel());
  draw();
}

// ---- Clock (system time and time zone) ----
function tick(){var t=C.clockText(new Date(),CLOCK_24H),el=document.getElementById("clock");if(el.textContent!=t){el.textContent=t;if(ckPage)draw()}}

// ---- Start-up: fetch settings, then build the screen ----
function start(cfg){
  CFG=cfg;
  try{U.set(localStorage.getItem("units")=="metric")}catch(e){}
  THEMES=cfg.themes;DEF=THEMES[0];
  CLOCK_24H=!!cfg.clock24h;
  BOOT_MS=cfg.bootMs;STARTUP_MS=cfg.startupMs;SPEED_MAX_MPH=cfg.speedMaxMph||120;
  SETS.foot=C.fitButtons(cfg.footButtons,B.OSB,ORDER);
  SETS.eva=C.fitButtons({},B.OSB,ORDER);
  PAD_BASE=cfg.pad.base;
  var pm=C.buildPadMap(ORDER,OSB,cfg.pad.buttons,PAD_BASE);PAD_MAP=pm.map;
  // Chord labels may come from any seated button set (the salvage spacing chord only exists on the salvage set).
  var anyLabel=[];["ship","ground","mining","salvage","scanning","turret"].forEach(function(k){C.flattenButtons(ORDER,SETS[k]).forEach(function(o){anyLabel.push(o.l)})});
  var problems=pm.problems.concat(C.validateChords(cfg.chords,anyLabel));
  problems.forEach(function(p){console.warn("[config] "+p)});
  chordInput=C.createChordInput({chords:cfg.chords,chordMs:cfg.chordMs,onPress:press,onChord:runChord,isBlocked:function(){return booting||starting||switching}});

  buildLabels();
  addEventListener("keydown",function(e){if(e.repeat)return;if(!live&&(e.key=="m"||e.key=="n")){demoShip(e.key=="m"?1:-1);return}
    if(!live&&e.key=="f"&&!starting){demoMode();return}
    if(!live&&e.key=="d"&&!starting){setDead(!dead);return} // demo: death screen on / off
    if(!live&&e.key=="q"&&!starting){var qs=["off","idle","aligning","traveling","cooldown"],qi=(qs.indexOf(S.ship.qt&&S.ship.qt.state)+1)%qs.length;S.ship.qt={state:qs[qi]};toast("Quantum: "+qs[qi]);simulate();return}
    if(!starting&&e.key=="p"){setUnits(!U.metric(),true);return} // units (AMPCD button 23 does the same)
    if(!live&&!starting&&e.key=="L"){S.sys.gear=1;t0=Date.now()-23000;simulate();return} // demo (Shift+L): jump to the landing
    if(!live&&!starting&&(e.key=="h"||e.key=="H")){hitFlash(e.key=="H"?2:1);return}
    if(!live&&!starting&&e.key=="s"){var sv=[0,0.4,1],si=(sv.indexOf(S.shaker)+1)%3;S.shaker=sv[si];setShaker(S.shaker);toast(["Stick shaker off","Stick shaker: light","Stick shaker: full"][si]);return}
    if(!live&&!starting&&e.key=="j"){demoRad=(demoRad+1)%3;S.actor.env=S.actor.env||{};S.actor.env.radiation=DEMO_RAD[demoRad];setRadiation(radLevel());draw();toast(["Radiation off","Radiation: elevated","Radiation: severe"][demoRad]);return}
    if(!live&&!starting&&e.key=="o"){S.actor.opMode={mining:"salvage",salvage:"refuel",refuel:"scanning",scanning:"turret",turret:"flight"}[S.actor.opMode]||"mining";simulate();return} // demo: mining, salvage, refuel, scanning, turret, flight
    if(!starting&&e.key=="g"){DIAG=!DIAG;draw();return} // Diagnostics page on / off (the AMPCD button does the same)
    if(!live&&!starting&&e.key=="i"){demoIntox=(demoIntox+1)%4;toast("Demo intoxication "+demoIntox);simulate();draw();return} // demo: intoxication 0 to 3 (On foot)
    if(!live&&!starting&&e.key=="u"){demoFill=demoFill?0:Math.max(0.001,(Date.now()-t0)/1000);toast(demoFill?"Demo: being refuelled":"Demo: refuel off");simulate();return} // demo: hydrogen fills at 9 %/min
    if(!live&&!starting&&e.key=="l"){S.crime=((S.crime||0)+1)%6;draw();toast("CrimeStat "+S.crime);return} // demo: CrimeStat 0 to 5
    if(!live&&!starting&&e.key=="k"){demoMsl=(demoMsl+1)%3;setMissile(demoMsl);toast(["Missile warning off","Missile: minor","Missile: major"][demoMsl]);return}ALL.forEach(function(o){if(o.key==e.key)input(o)})});
  window.mfd.onTelemetry(window.updateTelemetry);
  window.mfd.onNotice(function(n){toast(n.text,n.warn)});
  window.mfd.onLink(function(s){linkUp=s.connected;linkWhy=s.connected?"":s.reason||"";draw()});
  setInterval(simulate,1000);
  setInterval(tick,1000);tick();
  requestAnimationFrame(poll);
  hidStart();
  // After the start-up screen: in demo mode show the first demo ship; with live data, play the boot screen for the ship already reported.
  // Then pick the display mode from the player's state (seated, on foot, EVA).
  var afterStart=function(){
    if(!live){S.actor.locomotion="seated";demoShip(0);return}
    var m=C.modeFor(S.actor);
    if(m!="ship")setMode(m,true);
    else if(S.ship.name&&S.ship.name!="Ship")boot(themeFor(S.ship.manufacturer||S.ship.name))};
  var next=cfg.startup?function(){startup(afterStart,cfg.powerUp)}:function(){starting=false;afterStart()};
  if(cfg.powerUp)powerUp(next);else next();
}

if(!window.mfd){document.getElementById("sub").textContent="Run this page with the app (npm start)";return}
window.mfd.getConfig().then(start,function(e){console.error("[config] "+e);document.getElementById("sub").textContent="Settings could not be loaded"});
})();
