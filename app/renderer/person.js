/* Personal pages: On foot and EVA. Builds the page markup as text (no DOM), so the tests can check it.
   Loaded in the renderer as window.MFDPerson, and by the tests with require().

   Input is S.actor, filled by the telemetry adapter (src/adapter.js):
     vitals: {health, oxygen, nutrition, hydration} in percent 0-100, heartRate (bpm), gravity (g), pressure (atm), bodyTemp
     env:    {temp (environmental temperature in deg C, as the game sends it; shown in deg F), radiation, breathable (true/false)}
     limbs:  {head, torso, rightArm, leftArm, rightLeg, leftLeg} in percent 0-100, or missing.
   Any value can be missing (null or undefined); it is drawn as "--".

   Limbs: the game does not send per-limb data yet. The body figure is already drawn as six separate parts,
   each coloured by its own value, so per-limb data shows up as soon as the adapter fills S.actor.limbs.
   The figure faces the viewer, so the player's right arm and leg are on the left of the screen. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDPerson = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  // Body parts: key in S.actor.limbs, on-screen name, outline on the On-foot figure, outline on the EVA suit.
  var PARTS = [
    ["head", "Head", '<rect x="63" y="49" width="32" height="36" rx="13"/>', '<rect x="68" y="4" width="44" height="44" rx="19"/>'],
    ["torso", "Torso", '<path d="M59 91L99 91L110 108L99 160L59 160L48 108Z"/>', '<path d="M64 50H116L124 75L111 118H69L56 75Z"/>'],
    ["rightArm", "Right arm", '<path d="M45 96L33 104L20 158L33 163L52 116Z"/>', '<path d="M53 55L38 65L20 108L34 115L61 77Z"/>'],
    ["leftArm", "Left arm", '<path d="M113 96L125 104L138 158L125 163L106 116Z"/>', '<path d="M127 55L142 65L160 108L146 115L119 77Z"/>'],
    ["rightLeg", "Right leg", '<path d="M59 166L77 166L74 221L68 244L51 244L54 211Z"/>', '<path d="M69 124H88L84 166L77 183H57L63 161Z"/>'],
    ["leftLeg", "Left leg", '<path d="M81 166L99 166L104 211L107 244L90 244L84 221Z"/>', '<path d="M92 124H111L117 161L123 183H103L96 166Z"/>']
  ];

  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(p) { return Math.max(0, Math.min(100, p)); }
  function level(p) { return p < 25 ? "bad" : p < 50 ? "warn" : "ok"; }
  function lv(p) { return num(p) ? level(clamp(p)) : "none"; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function pct(v) { return num(v) ? Math.round(clamp(v)) + '<span class="pu">%</span>' : "--"; }
  function fixed(v, d, unit) { return num(v) ? (v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + (unit ? '<span class="pu">' + unit + "</span>" : "") : "--"; }
  // Environmental temperature: the game sends Celsius, the screen shows Fahrenheit.
  function cToF(c) { return c * 9 / 5 + 32; }
  function temp(c) {
    if (!num(c)) return "--";
    var f = Math.round(U.temp(c));
    return (f < 0 ? "−" : "") + Math.abs(f) + '<span class="pu">' + U.deg() + "</span>";
  }

  // Label, bar, value on one line (EVA).
  function barRow(label, v) {
    var l = lv(v), w = num(v) ? clamp(v) : 0;
    return '<div class="pbr"><span>' + label + '</span><div class="pbar pp-' + l + '"><i style="width:' + r2(w) + '%"></i></div><b class="pp-' + l + '">' + pct(v) + "</b></div>";
  }
  function stat(label, html, cls) { return '<div class="ps' + (cls ? " " + cls : "") + '"><span>' + label + "</span><b>" + html + "</b></div>"; }

  // Per-limb summary for the caption: "No data", "All nominal", or the weakest part.
  function limbSummary(limbs) {
    var worst = null;
    PARTS.forEach(function (p) {
      var v = limbs && limbs[p[0]];
      if (num(v) && (!worst || v < worst.v)) worst = { name: p[1], v: clamp(v) };
    });
    if (!worst) return { has: false, text: "No data", level: "none" };
    if (worst.v >= 50) return { has: true, text: "All nominal", level: "ok" };
    return { has: true, text: worst.name + " " + Math.round(worst.v) + "%", level: level(worst.v) };
  }

  // Body figure. kind "foot" (plain figure) or "eva" (suit with helmet, visor, backpack and chest panel).
  function figure(kind, limbs) {
    var eva = kind === "eva", i = eva ? 3 : 2;
    var h = '<svg class="pfig" viewBox="' + (eva ? "14 0 152 188" : "14 44 130 206") + '" role="img" aria-label="Body status">';
    if (eva) h += '<rect class="pf-pack" x="54" y="38" width="72" height="84" rx="8"/>';
    PARTS.forEach(function (p) {
      var v = limbs && limbs[p[0]];
      h += '<g class="pf pf-' + lv(v) + '" data-part="' + p[0] + '">' + p[i] + "</g>";
    });
    if (eva) {
      h += '<rect class="pf-visor" x="74" y="14" width="32" height="22" rx="8"/>';
      h += '<rect class="pf-panel" x="76" y="64" width="28" height="19" rx="2"/>';
      h += '<circle class="pf-led" cx="83" cy="73" r="2"/><circle class="pf-led" cx="91" cy="73" r="2"/><circle class="pf-led" cx="99" cy="73" r="2"/>';
    }
    return h + "</svg>";
  }

  // Heart rate: grey when missing, amber outside 50 to 140 bpm (a rough "out of normal range"; tune with live data).
  function hrLevel(v) { return !num(v) ? "none" : v < 50 || v > 140 ? "warn" : "ok"; }

  // Oxygen ring with tick marks. Status word: Nominal, Low (below 50%), Critical (below 25%).
  var RING_R = 92, RING_C = 2 * Math.PI * RING_R;
  function o2Status(v) { return !num(v) ? "No data" : v < 25 ? "Critical" : v < 50 ? "Low" : "Nominal"; }
  function ring(v, note) {
    var l = lv(v), h = '<svg class="pring" viewBox="0 0 220 220" role="img" aria-label="Oxygen ' + (num(v) ? Math.round(clamp(v)) + "%" : "no data") + '">';
    h += '<circle class="pr-track" cx="110" cy="110" r="' + RING_R + '"/>';
    if (num(v) && v > 0) h += '<circle class="pr-fill pp-' + l + '" cx="110" cy="110" r="' + RING_R + '" stroke-dasharray="' + r2(RING_C * clamp(v) / 100) + " " + r2(RING_C) + '" transform="rotate(-90 110 110)"/>';
    for (var a = 0; a < 360; a += 15) h += '<path class="pr-tick" d="M110 30V38" transform="rotate(' + a + ' 110 110)"/>';
    h += '<text class="pr-k" x="110" y="80">OXYGEN</text>';
    h += '<text class="pr-v pp-' + l + '" x="110" y="128">' + (num(v) ? Math.round(clamp(v)) + '<tspan class="pr-u">%</tspan>' : "--") + "</text>";
    h += '<text class="pr-s pp-' + l + '" x="110" y="152">' + o2Status(v).toUpperCase() + "</text>";
    if (note) h += '<text class="pr-n" x="110" y="172">' + note + "</text>";
    return h + "</svg>";
  }

  function warning(env, text) {
    // The banner keeps its space when hidden, so the page doesn't jump when the air changes.
    return '<div class="pwarn' + (env && env.breathable === false ? "" : " off") + '">' + text + "</div>";
  }

  // ---- On foot: mobiLink "Personal status" page ----
  // Centre: the anatomy picture from the user's concept (img/anatomy.png, 380 x 925, cropped from "OnFoot concept.png"),
  // with light effects drawn over it in the picture's own coordinates. What drives them:
  //   body colour    <- health, per body zone: unchanged when good, recoloured amber below 50% and red below 25%.
  //                     Each zone uses S.actor.limbs for that part when the game sends it, otherwise overall health.
  //   lungs          <- oxygen: the part above the oxygen level is dimmed, with a thin level line
  //   heart          <- heart rate: glows on every beat (a double "lub-dub" flash)
  //   arteries       <- pulses of light travel along the main arteries on every beat; warm white when oxygen is good,
  //                     violet when low, blue when critical
  //   thermal tint   <- body temperature: faint red above normal, faint blue below
  //   ECG trace      <- heart rate: one beat per cycle, in step with the heart
  // The page is redrawn every update, which would restart the animations. So the screen keeps a running beat phase
  // (createBeat) and each redraw starts the animations at that point of the beat (negative animation-delay).
  var FIG_W = 380, FIG_H = 925;
  // Body zones (picture coordinates). The figure faces the viewer, so the player's right side is on the left of the screen.
  var ZONES = {
    head: "0,0 380,0 380,140 0,140",
    torso: "120,140 260,140 272,230 280,330 286,420 94,420 100,330 108,230",
    rightArm: "0,140 120,140 108,230 100,330 94,420 72,560 0,560",
    leftArm: "380,140 260,140 272,230 280,330 286,420 308,560 380,560",
    rightLeg: "86,420 190,420 190,925 76,925",
    leftLeg: "190,420 294,420 304,925 190,925"
  };
  // Lungs as drawn in the picture, and their top and bottom.
  var LUNGS = ["165,182 148,189 134,210 125,245 122,275 128,296 150,302 176,300 179,270 173,250 181,228 179,198",
    "215,182 238,190 252,214 259,248 261,284 255,300 232,303 208,299 205,268 222,242 222,206"];
  var LUNG_TOP = 182, LUNG_BOT = 303;
  // Main arteries traced over the picture, each starting at the heart.
  var ARTERIES = [
    "M198 268L199 330L199 385L176 402L158 428L147 462L139 500L138 560L138 600L134 650L132 700L132 760L135 820L138 860",
    "M201 268L201 330L202 385L226 404L238 432L245 466L248 500L248 560L246 600L245 650L247 700L248 760L248 820L247 860",
    "M195 192L165 169L130 172L110 186L99 208L92 240L85 280L76 320L65 360L55 400L45 440L38 480L35 500",
    "M206 190L240 168L275 173L295 190L305 215L312 260L320 300L330 340L338 380L345 420L350 460L352 490",
    "M197 205L197 160L195 130L192 105",
    "M203 205L205 160L207 130L210 105"
  ];
  var HEART = { cx: 201, cy: 235, rx: 34, ry: 40 };
  var SCAN_MS = 5000; // one sweep of the scan line

  // Running heartbeat phase, so animations carry on smoothly across redraws and changes of heart rate.
  // at(bpm, nowMs) -> {period (ms) or null, phase 0-1}.
  function createBeat() {
    var phase = 0, t = null, period = null;
    return {
      at: function (bpm, now) {
        if (t !== null && period) phase = (phase + (now - t) / period) % 1;
        t = now;
        period = num(bpm) && bpm >= 20 && bpm <= 250 ? 60000 / bpm : null;
        return { period: period, phase: phase };
      }
    };
  }
  // CSS variables for the animations: beat length and a negative delay that starts them at the current phase.
  function beatStyle(beat) {
    if (!beat || !beat.period) return "";
    return "--beat:" + Math.round(beat.period) + "ms;--del:" + -Math.round(beat.phase * beat.period) + "ms";
  }

  // Body temperature (deg C, assumed like the environment's; to confirm with live data). Normal 36.1 to 37.5.
  // -> {level, text, tint ("hot", "cold" or ""), amount 0-1 for the tint}
  function bodyTemp(c) {
    if (!num(c)) return { level: "none", text: "No data", tint: "", amount: 0 };
    if (c >= 39) return { level: "bad", text: "High", tint: "hot", amount: 1 };
    if (c > 37.5) return { level: "warn", text: "Elevated", tint: "hot", amount: r2((c - 37.5) / 1.5) };
    if (c <= 35) return { level: "bad", text: "Hypothermic", tint: "cold", amount: 1 };
    if (c < 36.1) return { level: "warn", text: "Low", tint: "cold", amount: r2((36.1 - c) / 1.1) };
    return { level: "ok", text: "Normal", tint: "", amount: 0 };
  }

  // The anatomy figure: picture plus effect layers. a = S.actor, beat = {period, phase}, now = time in ms (scan line).
  // Layers, each an SVG over the picture in its coordinates:
  //   tint  (blend "color", kept inside the body by img/anatomy-mask.png): damaged zones, low-oxygen lungs
  //   heat  (blend "soft-light", inside the body): body temperature tint
  //   fx    (normal / screen): lung oxygen level, heart glow, arterial pulses
  //   sweep (blend "screen", inside the body): scan line
  function anatomy(a, beat, now) {
    a = a || {};
    var v = a.vitals || {}, limbs = a.limbs || {}, ol = lv(v.oxygen), bt = bodyTemp(v.bodyTemp);
    var vb = ' viewBox="0 0 ' + FIG_W + " " + FIG_H + '"';
    var lungClip = '<clipPath id="an-lungs">' + LUNGS.map(function (p) { return '<polygon points="' + p + '"/>'; }).join("") + "</clipPath>";
    var lvl = num(v.oxygen) ? r2(LUNG_BOT - (LUNG_BOT - LUNG_TOP) * clamp(v.oxygen) / 100) : null;
    var h = '<div class="an' + (beat && beat.period ? "" : " still") + '" role="img" aria-label="Body status"><img class="an-img" src="img/anatomy.png" alt="">';
    // Tint: damaged zones (blurred so parts blend into each other) and the oxygen part of the lungs when oxygen is low.
    h += '<svg class="an-fx an-tint" aria-hidden="true"' + vb + '><defs><filter id="an-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<filter id="an-soft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>' + lungClip + '</defs><g filter="url(#an-soft)">';
    PARTS.forEach(function (p) {
      var z = lv(num(limbs[p[0]]) ? limbs[p[0]] : v.health);
      h += '<polygon class="an-z z-' + z + '" data-part="' + p[0] + '" points="' + ZONES[p[0]] + '"/>';
    });
    h += "</g>";
    if (lvl !== null && ol !== "ok") h += '<g filter="url(#an-soft2)"><g clip-path="url(#an-lungs)"><rect class="an-o2 o2-' + ol + '" x="110" y="' + lvl + '" width="160" height="' + r2(LUNG_BOT + 5 - lvl) + '"/></g></g>';
    h += "</svg>";
    if (bt.tint) h += '<svg class="an-fx an-heat" aria-hidden="true"' + vb + '><rect class="' + bt.tint + '" width="' + FIG_W + '" height="' + FIG_H + '" style="opacity:' + r2(0.2 + 0.4 * bt.amount) + '"/></svg>';
    // Effects: lungs above the oxygen level dimmed (soft edge) with a thin level line, heart glow, arterial pulses.
    h += '<svg class="an-fx" aria-hidden="true"' + vb + '><defs>' +
      '<filter id="an-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>' +
      '<filter id="an-soft3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>' + lungClip.replace('id="an-lungs"', 'id="an-lungs2"') +
      '<radialGradient id="an-hg"><stop offset="0" stop-color="#ffb08a"/><stop offset=".45" stop-color="#ff5a3c" stop-opacity=".7"/><stop offset="1" stop-color="#ff3020" stop-opacity="0"/></radialGradient></defs>';
    if (lvl !== null) h += '<g filter="url(#an-soft3)"><g clip-path="url(#an-lungs2)"><rect class="an-empty" x="110" y="' + (LUNG_TOP - 10) + '" width="160" height="' + r2(lvl - LUNG_TOP + 10) + '"/></g></g>' +
      '<g clip-path="url(#an-lungs2)"><line class="an-lvl o2-' + ol + '" x1="110" y1="' + lvl + '" x2="270" y2="' + lvl + '"/></g>';
    h += '<ellipse class="an-heart" cx="' + HEART.cx + '" cy="' + HEART.cy + '" rx="' + HEART.rx + '" ry="' + HEART.ry + '" fill="url(#an-hg)"/>';
    h += '<g class="an-flow o2-' + ol + '" filter="url(#an-glow)">' + ARTERIES.map(function (d) { return '<path class="an-pulse" pathLength="100" d="' + d + '"/>'; }).join("") + "</g></svg>";
    // Outside cold or heat and radiation, as on the EVA suit (body temperature is the heat layer above).
    h += hazardLayer(suitEffects(a), num(now) ? now : 0, vb);
    // Scan line, carried on across redraws like the heartbeat.
    h += '<svg class="an-fx an-sweep" aria-hidden="true"' + vb + '><defs><linearGradient id="an-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe8ff" stop-opacity="0"/>' +
      '<stop offset=".85" stop-color="#7fe8ff" stop-opacity=".5"/><stop offset="1" stop-color="#c8f6ff" stop-opacity=".9"/></linearGradient></defs>' +
      '<rect class="an-scan" x="0" y="-60" width="' + FIG_W + '" height="60" fill="url(#an-sg)" style="animation-delay:' + -Math.round((num(now) ? now : 0) % SCAN_MS) + 'ms"/></svg>';
    return h + "</div>";
  }

  // ECG trace: one PQRST beat every 40 units, scrolling one beat per heartbeat. Flat line without a heart rate.
  function ecgTrace(beat, level) {
    var cyc = "l10 0l3 -3l3 3l3 0l2 3l3 -18l3 21l2 -6l3 0l4 -4l4 4", d = "M0 20";
    for (var i = 0; i < 5; i++) d += cyc;
    return '<svg class="ml-ecg ml-' + level + '" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true">' +
      (beat && beat.period ? '<path class="ml-ecg-run" d="' + d + '"/>' : '<path d="M0 20H120"/>') + "</svg>";
  }

  // Small line icons for the cards (20 x 20).
  var ICON = {
    health: "M10 3v14M3 10h14",
    heart: "M10 17C4 12 2 9 2 6.5A4 4 0 0 1 10 5a4 4 0 0 1 8 1.5C18 9 16 12 10 17Z",
    lungs: "M10 2v7M10 9l-3 3M10 9l3 3M7 5C4 5 2 10 2 15q0 3 3 2l3-1V7ZM13 5c3 0 5 5 5 10q0 3-3 2l-3-1V7Z",
    temp: "M8 3a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0ZM10 8v6",
    drop: "M10 2C6 8 4 11 4 13a6 6 0 0 0 12 0c0-2-2-5-6-11Z",
    food: "M3 9h14a7 7 0 0 1-14 0ZM7 3v3M10 2v4M13 3v3",
    env: "M2 15h16M5 15a5 5 0 0 1 10 0M10 3v3M3.5 6.5l2 2M16.5 6.5l-2 2",
    grav: "M10 2v10M6 8l4 4 4-4M3 17h14",
    press: "M3 14a7 7 0 1 1 14 0M10 14l4-5",
    rad: "M10 10m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 2l3 5h-6ZM3 15l6-3-3 6ZM17 15l-6-3 3 6Z",
    air: "M2 7h10a3 3 0 1 0-3-3M2 11h14a3 3 0 1 1-3 3M2 15h6",
    // Intoxication: a capsule pill split in two.
    pill: "M5.5 14.5a3.5 3.5 0 0 1 0-5l4-4a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0ZM7.5 7.5l5 5",
    body: "M10 2a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5M5 9h10M10 7v6M7 18l3-5 3 5"
  };
  function icon(k) { return '<svg class="ml-ic" viewBox="0 0 20 20" aria-hidden="true"><path d="' + ICON[k] + '"/></svg>'; }
  // One card: icon and label, value (coloured by level), then an optional extra line (bar, trace or status word).
  function card(ic, label, value, lvl, extra, cls) {
    return '<div class="ml-card' + (cls ? " " + cls : "") + '"><div class="ml-k">' + icon(ic) + "<span>" + label + "</span></div>" +
      '<b class="ml-v ml-' + lvl + '">' + value + "</b>" + (extra || "") + "</div>";
  }
  function mlBar(v) { return '<div class="ml-bar ml-' + lv(v) + '"><i style="width:' + (num(v) ? r2(clamp(v)) : 0) + '%"></i></div>'; }
  function note(text, lvl) { return '<div class="ml-n ml-' + lvl + '">' + text + "</div>"; }
  // Bad values stand out, good ones stay in plain text; bars and status words carry the green.
  function vlv(l) { return l === "ok" ? "" : l; }

  // mobiLink header, as on the start-up screen: link mark, MicroTech logo over the mobiLink wordmark.
  var MARK = '<svg class="ml-mark" viewBox="-5.5 -5.5 101 91" aria-hidden="true"><g fill="none" stroke-width="9" stroke-dasharray="77.83 17" stroke-dashoffset="-22.5">' +
    '<path class="su-l1" d="M20 24h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/>' +
    '<path class="su-l2" d="M54 0h16a20 20 0 0 1 20 20v16a20 20 0 0 1 -20 20h-16a20 20 0 0 1 -20 -20v-16a20 20 0 0 1 20 -20z"/></g></svg>';

  // The mobiLink page frame shared by On foot and EVA: header, Vitals column, figure, Environment column, footer.
  // p: {title, tagline, left, fig, below (panel under the figure), right, telemetry ("Personal", "Suit"), beat, link, version}
  function mlPage(p) {
    var link = p.link || "Demo", dot = link === "Live" ? "ok" : link === "Demo" ? "warn" : "bad";
    return '<div class="ml" style="' + beatStyle(p.beat) + '">' +
      '<div class="ml-hd">' + MARK + '<div class="ml-brand"><img class="ml-mt" src="img/microtech.svg" alt="MicroTech"><div class="ml-wm">mobi<b>Link</b></div></div>' +
        '<div class="ml-ttl"><b>' + p.title + "</b><span>" + p.tagline + "</span></div></div>" +
      '<div class="ml-main"><div class="ml-col"><h3>Vitals</h3>' + p.left + "</div>" +
        '<div class="ml-mid"><div class="ml-fig">' + p.fig + "</div>" + (p.below || "") + "</div>" +
        '<div class="ml-col"><h3>Environment</h3>' + p.right + "</div></div>" +
      '<div class="ml-ft"><span><i class="ml-dot ml-' + dot + '"></i>' + p.telemetry + " telemetry — " + link + "</span><span>mobiLink OS v" + (p.version || "") + "</span></div>" +
      "</div>";
  }
  // ---- Environment hazards: environmental temperature, atmosphere, radiation ----
  // Each gives {level: "ok" | "warn" | "bad" | "none", text (status word), tip (what to do)}.
  // Temperature limits in deg C (the game's unit). First guesses: tune them against what the game does to the player.
  var ENV_TEMP = { coldBad: -40, coldWarn: -10, hotWarn: 40, hotBad: 60 };
  // Radiation: ambient_radiation_rate. The schema gives no unit; logged live values are 0 away from radiation areas.
  // Anything above `warn` counts (minor alert), from `bad` it is a major alert. `bad` is a first guess: check in a radiation area.
  var RAD = { warn: 0.001, bad: 1 };
  function tempHazard(c) {
    if (!num(c)) return { level: "none", text: "No data", tip: "" };
    if (c <= ENV_TEMP.coldBad) return { level: "bad", text: "Extreme cold", tip: "Thermal protection needed" };
    if (c <= ENV_TEMP.coldWarn) return { level: "warn", text: "Cold", tip: "Wear insulated gear" };
    if (c >= ENV_TEMP.hotBad) return { level: "bad", text: "Extreme heat", tip: "Thermal protection needed" };
    if (c >= ENV_TEMP.hotWarn) return { level: "warn", text: "Hot", tip: "Limit exposure" };
    return { level: "ok", text: "Comfortable", tip: "" };
  }
  function airHazard(b) {
    if (b === true) return { level: "ok", text: "Breathable", tip: "" };
    if (b === false) return { level: "bad", text: "Not breathable", tip: "Helmet required" };
    return { level: "none", text: "No data", tip: "" };
  }
  function radHazard(r) {
    if (!num(r)) return { level: "none", text: "No data", tip: "" };
    if (r >= RAD.bad) return { level: "bad", text: "Severe", tip: "Leave the area" };
    if (r > RAD.warn) return { level: "warn", text: "Elevated", tip: "Limit exposure" };
    return { level: "ok", text: "Clear", tip: "" };
  }
  // Radiation is only shown while there is some (user 2026-12-20): it doesn't need watching the rest of the time.
  function radPresent(h) { return h.level === "warn" || h.level === "bad"; }
  // Intoxication (actor.vitals.intoxication_level, CIG's schema: 0 sober, 1 mildly intoxicated, 2 intoxicated,
  // 3 overdosed). Shown on the On-foot page only while above 0 (user 2026-12-20). null = sober or no data.
  function intoxState(l) {
    if (!num(l) || l < 1) return null;
    if (l >= 3) return { level: "bad", text: "Overdose", tip: "Get medical help" };
    if (l >= 2) return { level: "warn", text: "Intoxicated", tip: "" };
    return { level: "warn", text: "Mild", tip: "" };
  }
  // 0 = none, 1 = minor, 2 = major: drives the full-screen radiation alert in mfd.js.
  function radAlert(env) { var l = radHazard(env && env.radiation).level; return l === "bad" ? 2 : l === "warn" ? 1 : 0; }
  function hazards(a) {
    var e = (a && a.env) || {};
    return { temp: tempHazard(e.temp), air: airHazard(e.breathable), rad: radHazard(e.radiation) };
  }
  // Hazard panel under the figure: one row per hazard, the status word in its level colour (values and tips are in the
  // Environment column; the middle column is only about 215 px wide). Bad rows blink, warn rows get an amber edge.
  function hazardPanel(a) {
    var hz = hazards(a);
    function row(ic, label, h) {
      return '<div class="ml-hzr hz-' + h.level + '">' + icon(ic) + '<span class="hz-k">' + label + "</span>" + '<b class="hz-s">' + h.text + "</b></div>";
    }
    return '<div class="ml-hz"><h3>Hazards</h3>' + row("env", "Temp", hz.temp) + row("air", "Air", hz.air) + (radPresent(hz.rad) ? row("rad", "Radiation", hz.rad) : "") + "</div>";
  }
  // Environment column, the same on both pages.
  function envCards(a) {
    var v = a.vitals || {}, e = a.env || {}, hz = hazards(a);
    function alertCls(h) { return h.level === "bad" ? "alert" : h.level === "warn" ? "caution" : ""; }
    return card("env", "Env. temp", temp(e.temp), vlv(hz.temp.level), note(hz.temp.text, hz.temp.level), alertCls(hz.temp)) +
      card("grav", "Gravity", fixed(v.gravity, 2, "G"), "") +
      card("press", "Pressure", fixed(v.pressure, 2, "atm"), "") +
      (radPresent(hz.rad) ? card("rad", "Radiation", fixed(e.radiation, 2), vlv(hz.rad.level), note(hz.rad.text, hz.rad.level), alertCls(hz.rad)) : "") +
      card("air", "Atmosphere", '<span class="ml-sm">' + hz.air.text + "</span>", vlv(hz.air.level), hz.air.tip ? note(hz.air.tip, hz.air.level) : "", alertCls(hz.air));
  }
  function hrCard(v, beat) {
    var hr = hrLevel(v.heartRate);
    return card("heart", "Heart rate", (num(v.heartRate) ? Math.round(v.heartRate) : "--") + '<span class="pu">bpm</span>', vlv(hr), '<span class="ml-' + hr + '">' + ecgTrace(beat, hr) + "</span>");
  }
  function btCard(v) {
    var bt = bodyTemp(v.bodyTemp);
    return card("temp", "Body temp", num(v.bodyTemp) ? U.temp(v.bodyTemp).toFixed(1) + '<span class="pu">' + U.deg() + "</span>" : "--", vlv(bt.level), note(bt.text, bt.level));
  }

  // a = S.actor. opts: {beat: {period, phase} from createBeat, now: time in ms, link: "Live", "Demo" or "No link", version}
  function footPage(a, opts) {
    a = a || {}; opts = opts || {};
    var v = a.vitals || {}, beat = opts.beat || null;
    var left = card("health", "Health", pct(v.health), vlv(lv(v.health)), mlBar(v.health)) + hrCard(v, beat) +
      card("lungs", "Oxygen", pct(v.oxygen), vlv(lv(v.oxygen)), mlBar(v.oxygen)) + btCard(v) +
      card("drop", "Hydration", pct(v.hydration), vlv(lv(v.hydration)), mlBar(v.hydration)) +
      card("food", "Nutrition", pct(v.nutrition), vlv(lv(v.nutrition)), mlBar(v.nutrition));
    var ix = intoxState(v.intox);
    if (ix) left += card("pill", "Intoxication", '<span class="ml-sm">' + ix.text + "</span>", ix.level, ix.tip ? note(ix.tip, ix.level) : "", ix.level === "bad" ? "alert" : "caution");
    return mlPage({ title: "Personal status", tagline: "Intelligent connectivity · Enhanced awareness", left: left,
      fig: anatomy(a, beat, opts.now), below: hazardPanel(a), right: envCards(a), telemetry: "Personal", beat: beat, link: opts.link, version: opts.version });
  }

  // ---- EVA: mobiLink "EVA status" page, the On-foot layout with a spacesuit in place of the anatomy figure ----
  // Oxygen leads the Vitals column, with its status word. vitals.oxygen is the player's blood oxygen saturation
  // (CIG's documented schema, 2026-12-19), not the suit's air supply, so there is no "time left" estimate.
  // opts: as footPage.
  // EVA has no buttons (user, 2026-12-19), so the page fills the whole safe area (mfd.js hides the button labels):
  //   left:   Health panel (large), then vertical gauges for blood oxygen, body temp, hydration, nutrition
  //   middle: the suit figure, full height
  //   right:  Atmosphere and Exposure panels, then vertical gauges for env. temp, gravity, pressure, radiation
  //   bottom: heart rate across the full width, with a realistic scrolling ECG (ecgStrip)
  function evaPage(a, opts) {
    a = a || {}; opts = opts || {};
    var v = a.vitals || {}, e = a.env || {}, beat = opts.beat || null, hz = hazards(a);
    var hl = lv(v.health), bt = bodyTemp(v.bodyTemp), ol = lv(v.oxygen), gv = gravity(v.gravity), rad = radPresent(hz.rad);
    var left = '<div class="mx-hero mx-' + hl + '">' + head("health", "Health") +
        '<div class="mx-big"><b class="ml-v ml-' + vlv(hl) + '">' + pct(v.health) + "</b>" + note(healthWord(v.health), hl) + "</div>" + mlBar(v.health) + "</div>" +
      '<div class="mx-gs">' +
        vgauge({ ic: "lungs", k: "Blood O2", val: pct(v.oxygen), fill: v.oxygen, lvl: ol, word: o2Status(v.oxygen) }) +
        vgauge({ ic: "temp", k: "Body", val: num(v.bodyTemp) ? U.temp(v.bodyTemp).toFixed(1) + '<span class="pu">' + U.deg() + "</span>" : "--",
          fill: scale(v.bodyTemp, 33, 41), lvl: bt.level, word: bt.text, band: [scale(36.1, 33, 41), scale(37.5, 33, 41)] }) +
        vgauge({ ic: "drop", k: "Water", val: pct(v.hydration), fill: v.hydration, lvl: lv(v.hydration) }) +
        vgauge({ ic: "food", k: "Food", val: pct(v.nutrition), fill: v.nutrition, lvl: lv(v.nutrition) }) +
      "</div>";
    // Outside air that can't be breathed is normal on EVA, so it is shown calmly ("Suit sealed", cyan, a slow
    // breathing light) instead of as a red alarm that would never go away. (The stream can't say if the helmet is on.)
    var atm = hz.air.level === "bad"
      ? '<div class="mx-hero mx-atm mx-sealed">' + head("air", "Atmosphere") +
          '<b class="mx-word"><i class="mx-breath"></i>Suit sealed</b>' + note("Outside air not breathable", "none") + "</div>"
      : '<div class="mx-hero mx-atm mx-' + hz.air.level + '">' + head("air", "Atmosphere") +
          '<b class="mx-word ml-' + hz.air.level + '">' + hz.air.text + "</b>" + "</div>";
    var right = atm +
      '<div class="mx-exp">' + head("env", "Exposure") +
        hzRow("Temp", hz.temp) + (rad ? hzRow("Radiation", hz.rad) : "") + hzRow("Gravity", gv) + "</div>" +
      '<div class="mx-gs"' + (rad ? "" : ' style="grid-template-columns:repeat(3,1fr)"') + ">" +
        vgauge({ ic: "env", k: "Temp", val: temp(e.temp), fill: scale(e.temp, -250, 150), lvl: hz.temp.level, word: hz.temp.text,
          band: [scale(ENV_TEMP.coldWarn, -250, 150), scale(ENV_TEMP.hotWarn, -250, 150)] }) +
        vgauge({ ic: "grav", k: "Gravity", val: fixed(v.gravity, 2, "G"), fill: scale(v.gravity, 0, 2), lvl: num(v.gravity) ? "info" : "none", word: gv.text }) +
        vgauge({ ic: "press", k: "Press.", val: fixed(v.pressure, 2, "atm"), fill: scale(v.pressure, 0, 1.5), lvl: num(v.pressure) ? "info" : "none", word: num(v.pressure) && v.pressure < 0.05 ? "Vacuum" : "" }) +
        (rad ? vgauge({ ic: "rad", k: "Rad.", val: fixed(e.radiation, 2), fill: scale(e.radiation, 0, RAD.bad * 2), lvl: hz.rad.level, word: hz.rad.text }) : "") +
      "</div>";
    var link = opts.link || "Demo", dot = link === "Live" ? "ok" : link === "Demo" ? "warn" : "bad";
    return '<div class="ml mx" style="' + beatStyle(beat) + '">' +
      '<div class="ml-hd">' + MARK + '<div class="ml-brand"><img class="ml-mt" src="img/microtech.svg" alt="MicroTech"><div class="ml-wm">mobi<b>Link</b></div></div>' +
        '<div class="ml-ttl"><b>EVA status</b><span>Extravehicular activity · Suit life support</span></div></div>' +
      '<div class="mx-main"><div class="mx-col"><h3>Vitals</h3>' + left + '</div><div class="mx-fig">' + suit(a, beat, opts.now) + "</div>" +
        '<div class="mx-col"><h3>Environment</h3>' + right + "</div></div>" +
      ecgStrip(v, beat) +
      '<div class="ml-ft"><span><i class="ml-dot ml-' + dot + '"></i>Suit telemetry — ' + link + "</span><span>mobiLink OS v" + (opts.version || "") + "</span></div>" +
      "</div>";
  }
  // ---- Realistic ECG for the EVA heart-rate strip ----
  // One heartbeat as a sum of smooth bumps (P wave, Q, R spike, S, T wave), times in ms from the start of the beat.
  // The complex keeps its real length whatever the heart rate (only squeezed when beats are very short), and the
  // trace moves at a fixed "paper speed", so a faster heart rate draws the beats closer together, as on a real monitor.
  var ECG_WAVES = [[90, 22, 0.11], [168, 7, -0.13], [190, 8, 1], [212, 9, -0.28], [400, 45, 0.27]]; // [centre ms, width ms, height]
  var ECG_SPEED = 0.12;            // px per ms (120 px per second)
  var ECG_W = 560, ECG_H = 64;     // strip size in px (the viewBox)
  function ecgAt(ms, period) {
    var k = Math.min(1, period / 620), y = 0;
    ECG_WAVES.forEach(function (w) { var d = (ms - w[0] * k) / (w[1] * k); y += w[2] * Math.exp(-d * d / 2); });
    return y;
  }
  // Path for enough beats to fill the strip plus one, for a scroll of one beat per heartbeat; base line at 70% height.
  function ecgPath(period) {
    var bw = period * ECG_SPEED, n = Math.ceil(ECG_W / bw) + 1, d = "", base = ECG_H * 0.7, amp = ECG_H * 0.62;
    for (var x = 0; x <= n * bw; x += 1.5) {
      var y = base - amp * ecgAt((x % bw) / ECG_SPEED, period);
      d += (x ? "L" : "M") + r2(x) + " " + r2(y);
    }
    return { d: d, bw: r2(bw) };
  }
  function ecgStrip(v, beat) {
    var hr = hrLevel(v.heartRate), live = beat && beat.period, p = live ? ecgPath(beat.period) : null;
    var line = live ? '<g class="mx-run" style="--bw:' + p.bw + 'px"><path class="mx-glow" d="' + p.d + '"/><path d="' + p.d + '"/></g>'
      : '<path d="M0 ' + ECG_H * 0.7 + "H" + ECG_W + '"/>';
    return '<div class="mx-ecg">' +
      '<div class="mx-hrv">' + head("heart", "Heart rate") +
        '<div class="mx-big"><svg class="mx-heart ml-' + hr + (live ? " beat" : "") + '" viewBox="0 0 20 20" aria-hidden="true"><path d="' + ICON.heart + '"/></svg>' +
        '<b class="ml-v ml-' + vlv(hr) + '">' + (num(v.heartRate) ? Math.round(v.heartRate) : "--") + '<span class="pu">bpm</span></b></div></div>' +
      '<svg class="mx-trace ml-' + hr + '" viewBox="0 0 ' + ECG_W + " " + ECG_H + '" preserveAspectRatio="none" aria-hidden="true">' + line + "</svg></div>";
  }
  function head(ic, label) { return '<div class="ml-k">' + icon(ic) + "<span>" + label + "</span></div>"; }
  function healthWord(v) { return !num(v) ? "No data" : v < 25 ? "Critical" : v < 50 ? "Injured" : "Nominal"; }
  function hzRow(label, h) { return '<div class="ml-hzr hz-' + h.level + '"><span class="hz-k">' + label + '</span><b class="hz-s">' + h.text + "</b></div>"; }
  // Gravity in G: zero-G is normal on EVA, so only high gravity is a warning.
  function gravity(g) {
    if (!num(g)) return { level: "none", text: "No data" };
    if (g < 0.05) return { level: "ok", text: "Zero-G" };
    if (g < 0.7) return { level: "ok", text: "Low-G" };
    if (g <= 1.3) return { level: "ok", text: "Normal" };
    return { level: "warn", text: "High-G" };
  }
  // value -> 0..100 along a scale from lo to hi (null without a value)
  function scale(v, lo, hi) { return num(v) ? clamp((v - lo) / (hi - lo) * 100) : null; }
  // Vertical gauge: value on top, a segmented tube filled from the bottom (an optional shaded band marks the normal
  // range), then icon, short label and status word. lvl: ok, warn, bad, info (no judgement, cyan) or none (no data).
  function vgauge(g) {
    var f = num(g.fill) ? r2(clamp(g.fill)) : 0, lvl = num(g.fill) ? g.lvl : "none";
    return '<div class="vg vg-' + lvl + '"><b class="vg-v">' + g.val + "</b>" +
      '<div class="vg-t">' + (g.band ? '<i class="vg-band" style="bottom:' + r2(g.band[0]) + "%;height:" + r2(g.band[1] - g.band[0]) + '%"></i>' : "") +
        '<i class="vg-f" style="height:' + f + '%"></i></div>' +
      '<div class="vg-k">' + icon(g.ic) + "<span>" + g.k + '</span></div><div class="vg-w">' + (g.word ? g.word.replace("Hypothermic", "Hypo&shy;thermic") : "&nbsp;") + "</div></div>";
  }

  // ---- Spacesuit figure for the EVA page ----
  // Built on the anatomy figure's own silhouette (img/anatomy-mask.png, 380 x 925), so it has the same pose, size and
  // look as the On-foot figure: the silhouette is widened a little (a suit over the body) and filled with a dark
  // holographic blue with a glowing rim, then suit parts are drawn over it in thin light lines, like a technical
  // schematic: helmet and visor, collar ring, chest life-support unit, hoses, shoulder plates, belt, joint rings,
  // gloves and boots. What drives it:
  //   suit colour    <- health per zone (S.actor.limbs, otherwise overall health): amber below 50%, red below 25%
  //   helmet rim, visor and the chest unit's oxygen bar <- oxygen: blue when good, amber when low, red when critical
  //   chest unit light <- heart rate: blinks on every beat
  //   scan line      <- sweeps down every 5 s, as on the On-foot figure
  // A HUD frame (grid, ring behind the helmet, corner brackets) echoes the On-foot picture's background.
  // ---- Hazard effects on the suit (user, 2026-12-19) ----
  // fx: env "cold" | "hot" | "" with envLevel "warn" | "bad" (outside temperature), rad "" | "warn" | "bad",
  // body "cold" | "hot" | "" with bodyAmt 0-1 (body temperature, as on the On-foot figure).
  function suitEffects(a) {
    var e = (a && a.env) || {}, v = (a && a.vitals) || {}, th = tempHazard(e.temp), rh = radHazard(e.radiation).level, bt = bodyTemp(v.bodyTemp);
    var env = th.level === "warn" || th.level === "bad" ? (e.temp < 0 ? "cold" : "hot") : "";
    return { env: env, envLevel: env ? th.level : "", rad: rh === "warn" || rh === "bad" ? rh : "",
      body: bt.tint, bodyAmt: bt.tint ? r2(0.35 + 0.5 * bt.amount) : 0 };
  }
  // Radiation specks: fixed points spread over the suit (picture coordinates), [x, y, radius]. The first 12 show for
  // elevated radiation, all of them when it is severe.
  var SPECKS = (function () {
    var out = [], seed = 7, polys = PARTS.map(function (p) { return ZONES[p[0]].split(" ").map(function (q) { return q.split(",").map(Number); }); });
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function inside(pt, poly) {
      var c = false;
      for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        if ((poly[i][1] > pt[1]) !== (poly[j][1] > pt[1]) && pt[0] < (poly[j][0] - poly[i][0]) * (pt[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c;
      }
      return c;
    }
    // Keep to the body's core: x within the silhouette's rough width at that height.
    function onBody(x, y) {
      if (y < 160 || y > 900) return false;
      if (y < 420) return (x > 112 && x < 268) || (y > 200 && y < 540 && (x > 50 && x < 98 || x > 282 && x < 330));
      return (x > 104 && x < 176) || (x > 204 && x < 276);
    }
    while (out.length < 28) {
      var x = Math.round(30 + rnd() * 320), y = Math.round(150 + rnd() * 750);
      if (onBody(x, y) && polys.some(function (pl) { return inside([x, y], pl); })) out.push([x, y, rnd() < 0.3 ? 6.5 : 4.5]);
    }
    return out;
  })();
  var SUIT_FX_DEFS =
    // Band along the inside of the suit's edge: the widened silhouette minus a shrunken one.
    '<filter id="sv-cold" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="8" result="o"/>' +
      '<feMorphology in="SourceAlpha" operator="erode" radius="3" result="i"/><feComposite in="o" in2="i" operator="out" result="b"/>' +
      '<feGaussianBlur in="b" stdDeviation="3.5" result="bb"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency=".13" numOctaves="2" seed="4" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .92  0 0 0 0 .98  0 0 0 0 1  3.6 0 0 0 -1.6" result="sp"/>' +
      '<feComposite in="sp" in2="bb" operator="in" result="fr"/>' +
      '<feFlood flood-color="#d8f6ff" flood-opacity=".35"/><feComposite in2="bb" operator="in" result="hz"/>' +
      '<feMerge><feMergeNode in="hz"/><feMergeNode in="fr"/></feMerge></filter>' +
    '<filter id="sv-hot" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="9" result="o"/>' +
      '<feMorphology in="SourceAlpha" operator="erode" radius="10" result="i"/><feComposite in="o" in2="i" operator="out" result="b"/>' +
      '<feGaussianBlur in="b" stdDeviation="8" result="bb"/><feFlood flood-color="#ff7a2e"/><feComposite in2="bb" operator="in" result="c"/>' +
      '<feMerge><feMergeNode in="c"/><feMergeNode in="c"/></feMerge></filter>' +
    '<filter id="sv-rimr" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="9" result="a"/>' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="6" result="b"/><feComposite in="a" in2="b" operator="out" result="r"/>' +
      '<feFlood flood-color="#d4ff3f"/><feComposite in2="r" operator="in" result="c"/><feGaussianBlur in="c" stdDeviation="3" result="g"/>' +
      '<feMerge><feMergeNode in="g"/><feMergeNode in="c"/></feMerge></filter>' +
    '<radialGradient id="sv-vf" cx=".5" cy=".55" r=".62"><stop offset=".45" stop-color="#e8fbff" stop-opacity="0"/><stop offset=".8" stop-color="#e8fbff" stop-opacity=".45"/><stop offset="1" stop-color="#ffffff" stop-opacity=".85"/></radialGradient>' +
    '<radialGradient id="sv-bt-hot"><stop offset="0" stop-color="#ff5a2a" stop-opacity=".55"/><stop offset="1" stop-color="#ff5a2a" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sv-bt-cold"><stop offset="0" stop-color="#d6f3ff" stop-opacity=".7"/><stop offset="1" stop-color="#d6f3ff" stop-opacity="0"/></radialGradient>';
  // The same hazard effects for the On-foot figure, as one layer over the picture: frost or heat along the body's
  // edges, and the radiation flicker and specks. Empty when there is nothing to show.
  function hazardLayer(fx, t, vb) {
    if (!fx.env && !fx.rad) return "";
    var img = '<image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-';
    var h = '<svg class="an-fx an-haz" aria-hidden="true"' + vb + "><defs>" + SUIT_FX_DEFS + "</defs>";
    if (fx.env) h += '<g class="sv-' + fx.env + " sv-" + fx.envLevel + '" style="animation-delay:' + -(t % 2400) + 'ms">' + img + fx.env + ')"/></g>';
    if (fx.rad) {
      h += '<g class="sv-radrim" style="animation-delay:' + -(t % 900) + 'ms">' + img + 'rimr)"/></g><g class="sv-specks">';
      SPECKS.slice(0, fx.rad === "bad" ? SPECKS.length : 12).forEach(function (p, i) {
        h += '<circle class="sv-speck" cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" style="animation-delay:' + -((t + i * 397) % 1700) + 'ms"/>';
      });
      h += "</g>";
    }
    return h + "</svg>";
  }
  var HELMET_CUT = '<ellipse cx="190" cy="74" rx="61" ry="71" fill="#000"/><rect x="118" y="0" width="144" height="74" fill="#000"/>';
  function suit(a, beat, now) {
    a = a || {};
    var v = a.vitals || {}, limbs = a.limbs || {}, ol = lv(v.oxygen);
    var o2 = num(v.oxygen) ? clamp(v.oxygen) : 0;
    var vb = ' viewBox="0 0 ' + FIG_W + " " + FIG_H + '"';
    var fx = suitEffects(a), t = num(now) ? now : 0;
    var h = '<div class="an sv' + (beat && beat.period ? "" : " still") + '" role="img" aria-label="Suit status">';
    h += '<svg class="an-fx" aria-hidden="true"' + vb + "><defs>" +
      // Suit silhouette: the body mask, widened.
      '<filter id="sv-wide" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="dilate" radius="8"/></filter>' +
      // Rim: the widened silhouette minus a slightly smaller one, coloured and given a soft glow.
      '<filter id="sv-rim" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="8" result="a"/>' +
        '<feMorphology in="SourceAlpha" operator="dilate" radius="6" result="b"/><feComposite in="a" in2="b" operator="out" result="r"/>' +
        '<feFlood flood-color="#7fe0ff"/><feComposite in2="r" operator="in" result="c"/><feGaussianBlur in="c" stdDeviation="4" result="g"/>' +
        '<feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="c"/></feMerge></filter>' +
      // Undersuit seam: the body's own outline, faint, inside the suit.
      '<filter id="sv-seam" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.2" result="a"/>' +
        '<feComposite in="a" in2="SourceAlpha" operator="out" result="r"/><feFlood flood-color="#7fe0ff" flood-opacity=".35"/><feComposite in2="r" operator="in"/></filter>' +
      '<filter id="sv-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<filter id="sv-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>' +
      '<mask id="sv-m"><image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-wide)"/>' + HELMET_CUT + "</mask>" +
      // Everything but the inside of the helmet: the head itself is hidden by the glass dome.
      '<mask id="sv-nohead"><rect width="' + FIG_W + '" height="' + FIG_H + '" fill="#fff"/>' + HELMET_CUT + "</mask>" +
      '<linearGradient id="sv-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b4a66"/><stop offset=".45" stop-color="#123650"/><stop offset="1" stop-color="#0a2236"/></linearGradient>' +
      '<radialGradient id="sv-hi" cx=".5" cy=".32" r=".55"><stop offset="0" stop-color="#5fc8ff" stop-opacity=".35"/><stop offset="1" stop-color="#5fc8ff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="sv-glass" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#9fe8ff" stop-opacity=".28"/><stop offset=".6" stop-color="#3a8fc0" stop-opacity=".12"/><stop offset="1" stop-color="#0a2236" stop-opacity=".05"/></radialGradient>' +
      '<linearGradient id="sv-visor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff3ff" stop-opacity=".85"/><stop offset=".35" stop-color="#2f8fc4" stop-opacity=".75"/><stop offset="1" stop-color="#06233a" stop-opacity=".9"/></linearGradient>' +
      '<pattern id="sv-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#2a6d8f" stroke-width=".6"/></pattern>' +
      SUIT_FX_DEFS + "</defs>";
    // HUD frame behind the figure.
    h += '<rect class="sv-grid" width="' + FIG_W + '" height="' + FIG_H + '" fill="url(#sv-grid)"/>' +
      '<circle class="sv-hud" cx="190" cy="190" r="165"/><circle class="sv-hud thin" cx="190" cy="190" r="150" stroke-dasharray="3 9"/>' +
      '<path class="sv-hud" d="M18 70V18H70M310 18H362V70M18 855V907H70M310 907H362V855"/>';
    // Suit body, highlight, health tint, rim and undersuit seam.
    h += '<g mask="url(#sv-m)"><rect width="' + FIG_W + '" height="' + FIG_H + '" fill="url(#sv-body)"/><rect width="' + FIG_W + '" height="' + FIG_H + '" fill="url(#sv-hi)"/>' +
      '<g filter="url(#sv-soft)">';
    PARTS.forEach(function (p) {
      var z = lv(num(limbs[p[0]]) ? limbs[p[0]] : v.health);
      h += '<polygon class="sv-z z-' + z + '" data-part="' + p[0] + '" points="' + ZONES[p[0]] + '"/>';
    });
    h += "</g>";
    // Body temperature: a soft warm or cool glow from the chest, inside the suit.
    if (fx.body) h += '<ellipse class="sv-btemp sv-' + fx.body + '" cx="190" cy="300" rx="150" ry="260" fill="url(#sv-bt-' + fx.body + ')" style="opacity:' + fx.bodyAmt + '"/>';
    h += "</g>";
    h += '<g mask="url(#sv-nohead)"><image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-rim)"/>' +
      '<image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-seam)"/></g>';
    // Outside temperature: frost creeping in from the suit's edges (cold) or an orange glow on them (heat).
    if (fx.env) h += '<g class="sv-' + fx.env + " sv-" + fx.envLevel + '" mask="url(#sv-nohead)" style="animation-delay:' + -(t % 2400) + 'ms">' +
      '<image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-' + fx.env + ')"/></g>';
    // Suit parts in thin light lines.
    h += '<g class="sv-ln">' +
      // shoulder plates
      '<path d="M112 168Q128 150 158 152L150 196Q126 192 104 204Z"/><path d="M268 168Q252 150 222 152L230 196Q254 192 276 204Z"/>' +
      // collar ring
      '<ellipse cx="190" cy="146" rx="50" ry="13"/>' +
      // chest seams and centre line
      '<path d="M150 196Q190 214 230 196M190 214V408M118 330Q190 352 262 330"/>' +
      // belt with buckle
      '<path d="M100 420Q190 438 280 420M100 434Q190 452 280 434"/><rect x="176" y="424" width="28" height="22" rx="3"/>' +
      // thigh pockets
      '<rect x="98" y="470" width="30" height="46" rx="4"/><rect x="252" y="470" width="30" height="46" rx="4"/>' +
      // elbow rings and arm stripes
      '<path d="M58 318Q76 330 96 322M284 322Q304 330 322 318"/><path d="M98 220L72 310M282 220L308 310"/>' +
      // glove cuffs
      '<path d="M24 458Q42 470 62 462M318 462Q338 470 356 458"/>' +
      // knee pads and rings
      '<path d="M118 600Q140 590 162 600L158 640Q140 648 122 640Z"/><path d="M222 600Q244 590 266 600L262 640Q244 648 226 640Z"/>' +
      // boot cuffs and soles
      '<path d="M108 826Q136 838 162 826M220 826Q248 838 276 826"/><path d="M96 896H166M216 896H286"/>' +
      "</g>";
    // Hoses from the chest unit up to the collar.
    h += '<path class="sv-hose" d="M160 206Q140 186 150 158M220 206Q240 186 230 158"/>';
    // Chest life-support unit: oxygen bar and a light that blinks with the heartbeat.
    // Drawn at 140% of its first size (user, 2026-12-19), scaled about its centre (190, 243).
    h += '<g class="sv-chest" transform="translate(190 243) scale(1.4) translate(-190 -243)">' +
      '<rect class="sv-unit" x="160" y="214" width="60" height="58" rx="6"/>' +
      '<rect class="sv-o2bg" x="168" y="236" width="44" height="8" rx="2"/>' +
      (o2 > 0 ? '<rect class="sv-o2 o2-' + ol + '" x="168" y="236" width="' + r2(44 * o2 / 100) + '" height="8" rx="2"/>' : "") +
      '<text class="sv-t" x="190" y="230">O2</text>' +
      '<circle class="sv-led" cx="176" cy="258" r="3.5"/><circle class="sv-led beat" cx="190" cy="258" r="3.5"/><circle class="sv-led" cx="204" cy="258" r="3.5"/></g>';
    // Helmet: glass dome over the head, visor, rim lit by the oxygen level.
    h += '<ellipse class="sv-dome" cx="190" cy="74" rx="60" ry="70" fill="url(#sv-glass)"/>' +
      '<path class="sv-visor" d="M148 52Q190 28 232 52Q238 86 222 108Q190 122 158 108Q142 86 148 52Z" fill="url(#sv-visor)"/>' +
      '<path class="sv-shine" d="M158 52Q176 40 196 40"/>' +
      '<g filter="url(#sv-glow)"><ellipse class="sv-rim o2-' + ol + '" cx="190" cy="74" rx="60" ry="70"/></g>' +
      '<ellipse class="sv-rim line o2-' + ol + '" cx="190" cy="74" rx="60" ry="70"/>';
    // Extreme cold: the visor frosts over at its edges.
    if (fx.env === "cold" && fx.envLevel === "bad") h += '<path class="sv-vfrost" d="M148 52Q190 28 232 52Q238 86 222 108Q190 122 158 108Q142 86 148 52Z" fill="url(#sv-vf)"/>';
    // Radiation: the suit's outline flickers yellow-green and specks strike it, more of them when it is severe.
    if (fx.rad) {
      h += '<g class="sv-radrim" mask="url(#sv-nohead)" style="animation-delay:' + -(t % 900) + 'ms"><image href="img/anatomy-mask.png" width="' + FIG_W + '" height="' + FIG_H + '" filter="url(#sv-rimr)"/></g><g class="sv-specks">';
      SPECKS.slice(0, fx.rad === "bad" ? SPECKS.length : 12).forEach(function (p, i) {
        h += '<circle class="sv-speck" cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" style="animation-delay:' + -((t + i * 397) % 1700) + 'ms"/>';
      });
      h += "</g>";
    }
    h += "</svg>";
    // Scan line, as on the On-foot figure (kept inside the body by the same mask).
    h += '<svg class="an-fx an-sweep" aria-hidden="true"' + vb + '><defs><linearGradient id="sv-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe8ff" stop-opacity="0"/>' +
      '<stop offset=".85" stop-color="#7fe8ff" stop-opacity=".5"/><stop offset="1" stop-color="#c8f6ff" stop-opacity=".9"/></linearGradient></defs>' +
      '<rect class="an-scan" x="0" y="-60" width="' + FIG_W + '" height="60" fill="url(#sv-sg)" style="animation-delay:' + -Math.round((num(now) ? now : 0) % SCAN_MS) + 'ms"/></svg>';
    return h + "</div>";
  }

  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }

  // Oxygen time-left estimate from how fast the oxygen level has been falling.
  // add(timeMs, percent) each update; minutesLeft() gives minutes, or null when it isn't falling
  // or there isn't enough history yet (at least minSpanMs of samples, looking back windowMs).
  function createTrend(windowMs, minSpanMs) {
    windowMs = windowMs || 60000; minSpanMs = minSpanMs || 10000;
    var s = [];
    return {
      add: function (t, v) {
        if (!num(v)) return;
        if (s.length && v > s[s.length - 1].v + 0.5) s = []; // refilled: start again
        s.push({ t: t, v: v });
        while (s.length && s[0].t < t - windowMs) s.shift();
      },
      minutesLeft: function () {
        if (s.length < 2) return null;
        var a = s[0], b = s[s.length - 1];
        if (b.t - a.t < minSpanMs || b.v >= a.v) return null;
        var perMin = (a.v - b.v) / ((b.t - a.t) / 60000);
        return b.v / perMin;
      },
      reset: function () { s = []; }
    };
  }

  return { intoxState: intoxState, radPresent: radPresent, suitEffects: suitEffects, SPECKS: SPECKS, hazards: hazards, radAlert: radAlert, ENV_TEMP: ENV_TEMP, RAD: RAD, cToF: cToF, footPage: footPage, anatomy: anatomy, suit: suit, createBeat: createBeat, bodyTemp: bodyTemp, ZONES: ZONES, evaPage: evaPage, figure: figure, ring: ring, limbSummary: limbSummary, createTrend: createTrend, o2Status: o2Status, PARTS: PARTS };
});
