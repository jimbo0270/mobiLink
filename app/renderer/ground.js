/* Ground vehicle page: side-view hull gauge, speedometer (mph) and heading strip. Draws SVG and HTML as text, no DOM,
   so the tests can check it. Loaded in the renderer as window.MFDGround, and by the tests with require().

   - Hull: the side outline (from Outlines-clean/Ground, fitted to a 400 box) is drawn dim, and a bright fill clipped
     to it rises from the wheels in proportion to hull health: at 100% the whole vehicle is lit, and as hull drops the
     top edge of the fill sinks from the roof towards the ground. This works whichever way a vehicle faces.
     The view is cropped to the vehicle, so a side view takes little height.
   - Speed: the game sends metres per second; the gauge shows miles per hour. 240 degree scale from 0 to speedMaxMph
     (config.json "ground.speedMaxMph"). Faster than that pegs the needle, but the number still shows the real speed.
   - Heading: a compass strip under the speedometer (120 degrees around the heading), with the heading in a box.
     Heading in degrees, 0 = north. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./units.js"));
  else root.MFDGround = factory(root.MFDUnits);
})(typeof self !== "undefined" ? self : this, function (U) {
  "use strict";

  var MPH_PER_MS = 2.2369362920544; // 1 m/s = 2.23694 mph (3600 / 1609.344)
  var SWEEP = 240;                  // speedometer scale, degrees, centred on straight up
  // Plain stand-in when a vehicle has no outline: a simple truck side view.
  var FALLBACK = { d: "M20 240L20 190L70 150L230 150L260 185L380 192L380 240L330 240A35 35 0 0 0 260 240L140 240A35 35 0 0 0 70 240Z" +
    "M75 245A30 30 0 1 0 135 245A30 30 0 1 0 75 245ZM265 245A30 30 0 1 0 325 245A30 30 0 1 0 265 245Z", box: { x: 20, y: 150, w: 360, h: 125 } };

  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(p, lo, hi) { return Math.max(lo, Math.min(hi, p)); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function level(p) { return p < 25 ? "bad" : p < 50 ? "warn" : "ok"; }
  function norm(d) { return ((d % 360) + 360) % 360; }

  // Metres per second -> miles per hour (null when there is no number).
  function mph(ms) { return num(ms) ? Math.abs(ms) * MPH_PER_MS : null; }
  // 0-360 degrees -> N, NE, E ... NW.
  function cardinal(deg) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(norm(deg) / 45) % 8]; }
  // Heading as three digits: 7 -> "007". 359.6 rounds to "000".
  function hdgText(deg) { return ("00" + (Math.round(norm(deg)) % 360)).slice(-3); }

  // Point at an angle in degrees (0 = straight up, clockwise) on a circle.
  function polar(cx, cy, r, deg) {
    var a = deg * Math.PI / 180;
    return [r2(cx + r * Math.sin(a)), r2(cy - r * Math.cos(a))];
  }
  // Clockwise arc from angle a0 to a1 (a1 > a0, less than 360 degrees apart).
  function arc(cx, cy, r, a0, a1) {
    var p = polar(cx, cy, r, a0), q = polar(cx, cy, r, a1);
    return "M" + p[0] + " " + p[1] + "A" + r + " " + r + " 0 " + (a1 - a0 > 180 ? 1 : 0) + " 1 " + q[0] + " " + q[1];
  }
  // A tidy tick step for a scale: about six labelled ticks.
  function tickStep(max) {
    var steps = [5, 10, 20, 25, 50, 100, 200, 250, 500];
    for (var i = 0; i < steps.length; i++) if (max / steps[i] <= 7) return steps[i];
    return 1000;
  }

  // ---- Side-view hull gauge. opts: {shape: {d, box} or null, hull: 0-100 or null, id: unique clip id} ----
  // Top edge (outline coordinates) of the hull fill: the roof at 100%, the lowest point at 0%.
  function fillTop(box, hull) { return r2(box.y + box.h * (1 - clamp(hull, 0, 100) / 100)); }

  function side(opts) {
    var shape = opts.shape || FALLBACK, b = shape.box, id = opts.id || "gside", pad = 4;
    var hull = num(opts.hull) ? clamp(opts.hull, 0, 100) : null;
    var vb = [r2(b.x - pad), r2(b.y - pad), r2(b.w + 2 * pad), r2(b.h + 2 * pad)];
    var h = '<svg class="gside-svg" viewBox="' + vb.join(" ") + '" role="img" aria-label="Hull ' + (hull === null ? "no data" : Math.round(hull) + "%") + '">';
    h += '<defs><clipPath id="' + id + '"><path d="' + shape.d + '"/></clipPath></defs>';
    h += '<path class="g-hull-bg' + (opts.shape ? "" : " g-fallback") + '" d="' + shape.d + '"/>';
    if (hull !== null && hull > 0) {
      var top = fillTop(b, hull);
      h += '<rect class="g-hull g-' + level(hull) + '" clip-path="url(#' + id + ')" x="0" y="' + top + '" width="400" height="' + r2(400 - top) + '"/>';
    }
    return h + "</svg>";
  }

  // ---- Speedometer: a car-style gauge. speedMs: metres per second (or null), maxMph: top of the scale,
  // fromMs: the speed shown last time (the needle sweeps from there, so it moves smoothly between updates). ----
  // Metal bezel, shaded face, coloured band (green to 60% of the scale, amber to 80%, red above), white ticks and numbers,
  // a red needle with a metal centre cap, and a digital readout in mph with m/s underneath.
  var SP = { c: 120, band: 99, tick: 93, lab: 70, needle: 90 };
  function needleDeg(v, max) { return r2(-SWEEP / 2 + SWEEP * clamp(v === null ? 0 : v, 0, max) / max); }
  function speedo(speedMs, maxMph, fromMs) {
    // Metric (user 2026-12-28): the dial counts m/s, on a scale half as long (120 mph is 54 m/s), with mph underneath.
    var met = U.metric(), show = function (ms) { return met && num(ms) ? Math.abs(ms) : mph(ms); };
    var c = SP.c, v = show(speedMs), max = (num(maxMph) && maxMph > 0 ? maxMph : 120) * (met ? 0.5 : 1), a0 = -SWEEP / 2;
    var from = show(fromMs), to = needleDeg(v, max), fromDeg = from === null ? to : needleDeg(from, max);
    var h = '<svg class="sp" viewBox="0 0 240 240" role="img" aria-label="Speed ' + (v === null ? "no data" : Math.round(v) + " " + U.mph()) + '">';
    h += '<defs><radialGradient id="sp-face" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#1f2b36"/><stop offset=".7" stop-color="#0b1219"/><stop offset="1" stop-color="#05080c"/></radialGradient>' +
      '<linearGradient id="sp-bezel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9d3dc"/><stop offset=".35" stop-color="#5d6872"/><stop offset=".65" stop-color="#2a3138"/><stop offset="1" stop-color="#8d99a4"/></linearGradient>' +
      '<linearGradient id="sp-ndl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff7a5c"/><stop offset=".5" stop-color="#ff2d1a"/><stop offset="1" stop-color="#a5150a"/></linearGradient>' +
      '<radialGradient id="sp-cap" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e3e9ee"/><stop offset=".5" stop-color="#6b7680"/><stop offset="1" stop-color="#1c2228"/></radialGradient>' +
      '<filter id="sp-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>';
    h += '<circle cx="120" cy="120" r="116" fill="url(#sp-bezel)"/><circle cx="120" cy="120" r="109" fill="url(#sp-face)"/>';
    h += '<circle cx="120" cy="120" r="109" class="sp-rim"/>';
    // Coloured band, then a glowing arc showing the current speed just inside it.
    var bands = [[0, 0.6, "sp-g"], [0.6, 0.8, "sp-y"], [0.8, 1, "sp-r"]];
    bands.forEach(function (b) { h += '<path class="sp-band ' + b[2] + '" d="' + arc(c, c, SP.band, a0 + SWEEP * b[0], a0 + SWEEP * b[1]) + '"/>'; });
    if (v !== null && v > 0) {
      var ve = a0 + SWEEP * Math.min(v, max) / max;
      h += '<path class="sp-val" filter="url(#sp-glow)" d="' + arc(c, c, SP.band - 7, a0, ve) + '"/><path class="sp-val" d="' + arc(c, c, SP.band - 7, a0, ve) + '"/>';
    }
    var step = tickStep(max);
    for (var s = 0; s <= max + 1e-9; s += step / 4) {
      var a = a0 + SWEEP * s / max, major = Math.abs(s / step - Math.round(s / step)) < 1e-9, half = !major && Math.abs(s / (step / 2) - Math.round(s / (step / 2))) < 1e-9;
      var p = polar(c, c, SP.tick, a), q = polar(c, c, SP.tick - (major ? 14 : half ? 9 : 5), a);
      h += '<line class="sp-tick' + (major ? " mj" : "") + '" x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>';
      if (major) { var t = polar(c, c, SP.lab, a); h += '<text class="sp-lab" x="' + t[0] + '" y="' + r2(t[1] + 6) + '">' + Math.round(s) + "</text>"; }
    }
    h += '<text class="sp-unit" x="120" y="88">' + U.MPH() + "</text>";
    // Digital readout in a recessed window.
    h += '<rect class="sp-win" x="84" y="150" width="72" height="34" rx="4"/>';
    h += '<text class="sp-v' + (v === null ? " none" : "") + '" x="120" y="177">' + (v === null ? "--" : Math.round(v)) + "</text>";
    h += '<text class="sp-s" x="120" y="202">' + (v === null ? "" : (met ? Math.round(mph(speedMs)) + " mph" : Math.round(Math.abs(speedMs)) + " m/s")) + "</text>";
    // Needle (sweeps from the last speed to this one) and centre cap.
    h += '<g class="sp-needle" style="--from:' + fromDeg + "deg;--to:" + to + 'deg;transform:rotate(' + to + 'deg)">' +
      '<path class="sp-ndl-glow" filter="url(#sp-glow)" d="M117 128L119.2 ' + (120 - SP.needle) + 'H120.8L123 128Z"/>' +
      '<path fill="url(#sp-ndl)" d="M116.5 136L119.3 ' + (120 - SP.needle) + 'H120.7L123.5 136Z"/></g>';
    h += '<circle cx="120" cy="120" r="11" fill="url(#sp-cap)"/><circle cx="120" cy="120" r="4" fill="#0b0f13"/>';
    return h + "</svg>";
  }

  // ---- Heading strip: a compass tape showing 120 degrees around the heading, with the heading in a box in the middle.
  // heading: degrees (or null). Labels every 15 degrees: N, NE, E ... at the main points, numbers between. ----
  var TAPE = { w: 400, h: 42, span: 120 };
  function headingTape(heading) {
    var has = num(heading), hd = has ? norm(heading) : 0, ppd = TAPE.w / TAPE.span, mid = TAPE.w / 2;
    var h = '<svg class="hdg" viewBox="0 0 ' + TAPE.w + " " + TAPE.h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Heading ' + (has ? hdgText(hd) + " degrees" : "no data") + '">';
    h += '<rect class="hdg-bg" x="0" y="0" width="' + TAPE.w + '" height="' + TAPE.h + '" rx="4"/>';
    h += '<g class="hdg-tape' + (has ? "" : " none") + '">';
    var first = Math.ceil((hd - TAPE.span / 2) / 5) * 5;
    for (var d = first; d <= hd + TAPE.span / 2; d += 5) {
      var x = r2(mid + (d - hd) * ppd), n = norm(d), lab = n % 15 === 0;
      h += '<line class="hdg-t' + (lab ? " mj" : "") + '" x1="' + x + '" y1="' + TAPE.h + '" x2="' + x + '" y2="' + (TAPE.h - (lab ? 12 : 6)) + '"/>';
      if (lab) {
        var pt = n % 45 === 0 ? ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][n / 45] : String(n);
        h += '<text class="hdg-l' + (n % 45 === 0 ? " pt" : "") + (n === 0 ? " n" : "") + '" x="' + x + '" y="21">' + pt + "</text>";
      }
    }
    h += "</g>";
    // Centre box with the heading, and a marker pointing at the tape.
    h += '<rect class="hdg-box" x="' + (mid - 34) + '" y="2" width="68" height="25" rx="3"/>';
    h += '<text class="hdg-v' + (has ? "" : " none") + '" x="' + mid + '" y="21">' + (has ? hdgText(hd) + "\u00b0" : "---") + "</text>";
    h += '<path class="hdg-m" d="M' + (mid - 6) + " 27H" + (mid + 6) + "L" + mid + ' 34Z"/>';
    return h + "</svg>";
  }

  // ---- The whole page. ship: S.ship; outline: the vehicle's {variant, shape} entry or null; maxMph: scale top;
  // prevSpeed: the speed (m/s) shown on the last draw, for the needle sweep ----
  function page(ship, outline, maxMph, prevSpeed) {
    var hull = num(ship.hull) ? clamp(ship.hull, 0, 100) : null;
    var note = outline && outline.shape ? "" : !outline || !outline.outline ? "No outline for this vehicle" : "Outline file missing";
    var fuel = num(ship.fuel) ? clamp(ship.fuel, 0, 100) : null;
    var h = '<div class="box gvh"><div class="gvh-top"><span class="gk">Hull</span>' +
      '<b class="gvh-v gv g-' + (hull === null ? "none" : level(hull)) + '">' + (hull === null ? "--" : Math.round(hull) + '<span class="unit">%</span>') + "</b>" +
      (hull === null ? '<span class="gnote">No hull data</span>' : "") + (note ? '<span class="gnote">' + note + "</span>" : "") +
      (fuel !== null ? '<span class="gvh-fuel"><span class="gk">Fuel</span><span class="bar ' + (fuel < 25 ? "bad" : fuel < 50 ? "warn" : "") + '"><i style="width:' + fuel + '%"></i></span><b>' + Math.round(fuel) + "%</b></span>" : "") +
      "</div>" + side({ shape: outline && outline.shape, hull: hull, id: "gsideclip" }) + "</div>";
    h += '<div class="box gvd"><div class="sp-wrap">' + speedo(ship.speed, maxMph, prevSpeed) + "</div>" + headingTape(ship.heading) + "</div>";
    return { g: "auto 1fr", html: h };
  }

  return { mph: mph, cardinal: cardinal, hdgText: hdgText, tickStep: tickStep, fillTop: fillTop, side: side, speedo: speedo, headingTape: headingTape, page: page, arc: arc, FALLBACK: FALLBACK, MPH_PER_MS: MPH_PER_MS };
});
