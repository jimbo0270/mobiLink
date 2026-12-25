/* MFD core logic: no screen drawing, no Electron.
   The renderer loads this file with a <script> tag (it becomes window.MFDCore),
   and the tests load it with require(). Keep it free of DOM and Node calls. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---- Button table. Order on each edge: top and bottom left to right, left and right top to bottom.
  // go = switch page, next = step to the next page, k = state key shown as on/off,
  // cmd = command sent to the main process, g = arrow glyph, pw/d = demo power change.
  // Returns a fresh copy each call, because the renderer adds fields (edge, key, flash) to each button.
  function defaultButtons() {
    var L = function () {
      return [{ l: "Wpn up", g: "up", cmd: "pwr_wpn_up", pw: "wpn", d: 1 }, { l: "Wpn down", g: "dn", cmd: "pwr_wpn_down", pw: "wpn", d: -1 }, { l: "Eng up", g: "up", cmd: "pwr_eng_up", pw: "eng", d: 1 }, { l: "Eng down", g: "dn", cmd: "pwr_eng_down", pw: "eng", d: -1 }, { l: "Shld up", g: "up", cmd: "pwr_shd_up", pw: "shd", d: 1 }];
    };
    var G = function () { return [{ l: "Shld down", g: "dn", cmd: "pwr_shd_down", pw: "shd", d: -1 }]; };
    return {
      ORDER: ["T", "R", "B", "L", "G"],
      KEYS: "1234567890zxcvbqwerty".split(""),
      OSB: {
        // Exit seat (user 2026-12-19): momentary, no state (the stream has none); not linked yet, the game has no exit-seat action.
        T: [{ l: "Flt rdy", k: "flt", cmd: "flight_ready" }, { l: "Pwr all", k: "pwr", cmd: "pwr_all" }, { l: "Exit seat", cmd: "exit_seat" }, { l: "Accept", cmd: "accept" }, { l: "ATC", k: "atc", cmd: "atc" }],
        // Port lock flashes when pressed (user 2026-12-19): the stream has no port-lock state (doors.lock_state did not change).
        R: [{ l: "Gear", k: "gear", cmd: "gear" }, { l: "VTOL", k: "vtol", cmd: "vtol" }, { l: "Dock", k: "dock", cmd: "dock" }, { l: "Port lock", cmd: "portlock" }, { l: "Doors", k: "doors", cmd: "doors" }],
        // Mode (was Xtr1, user 2026-12-19): cycles the master mode; its label shows the current one (NAV / SCM / STLH).
        B: [{ l: "Stgr", k: "stgr", cmd: "stgr" }, { l: "Xfrm", k: "xfrm", cmd: "xfrm" }, { l: "Menu", next: 1 }, { l: "Quantum", k: "qdrive", cmd: "quantum" }, { l: "Mode", mm: 1, cmd: "master_mode" }],
        L: L(),
        // The sixth arrow is the GAIN-up button in the corner of the AMPCD (shield power down).
        G: G()
      },
      // Mining operator mode (user 2026-12-20): picked automatically while the seat is in mining mode. Same positions as
      // OSB (gamepad indexes, keys and ship power-arrow chords unchanged). Right edge: mining laser power up / down
      // (with a LASER call-out between them, like the ship power arrows on the left) and the three mining modules.
      // The game has no action for laser power, so those two are "game" in config.json: the AMPCD buttons are bound to
      // the laser power increase / decrease in the game's own keybindings, and the MFD sends nothing.
      // Perm mod = v_mining_use_permanent_modifier; Laser mode = switch the fracturing / extraction laser;
      // Jettison = drop volatile cargo (press twice, like Eject); Ping = radar ping; Flight = leave mining.
      // The stream has no state for any of these, so they flash when pressed (Gear keeps its light).
      MINING: {
        T: [{ l: "Flt rdy", k: "flt", cmd: "flight_ready" }, { l: "Pwr all", k: "pwr", cmd: "pwr_all" }, { l: "Exit seat", cmd: "exit_seat" }, { l: "Perm mod", cmd: "mining_perm" }, { l: "Laser mode", cmd: "mining_laser" }],
        R: [{ l: "Laser up", g: "up", cmd: "mining_pwr_up" }, { l: "Laser down", g: "dn", cmd: "mining_pwr_down" }, { l: "Mod 1", cmd: "mining_mod1" }, { l: "Mod 2", cmd: "mining_mod2" }, { l: "Mod 3", cmd: "mining_mod3" }],
        B: [{ l: "Ping", cmd: "ping" }, { l: "Jettison", arm: 1, cmd: "jettison" }, { l: "Menu", next: 1 }, { l: "Gear", k: "gear", cmd: "gear" }, { l: "Flight", cmd: "flight_mode" }],
        L: L(),
        G: G()
      },
      // Salvage operator mode (user 2026-12-20): same idea as MINING. Top = which salvage heads fire (focus left / all /
      // right, fracture, disintegrate); right = beam spacing up / down with a SPACING call-out (both together = toggle
      // the spacing axis, a chord in config.json), gimbal mode, center (reset gimbal), Flight; bottom = cycle the
      // modifiers (left head, right head, focused head, structural) around Menu. Left: ship power arrows unchanged.
      // Not on a button: the vehicle tractor beam distance + / - (Reclaimer-type ships only).
      SALVAGE: {
        T: [{ l: "Focus L", cmd: "salvage_focus_left" }, { l: "Focus all", cmd: "salvage_focus_all" }, { l: "Focus R", cmd: "salvage_focus_right" }, { l: "Fracture", cmd: "salvage_focus_fracture" }, { l: "Disint", cmd: "salvage_focus_disintegrate" }],
        R: [{ l: "Spacing up", g: "up", cmd: "salvage_spacing_up" }, { l: "Spacing down", g: "dn", cmd: "salvage_spacing_down" }, { l: "Gimbal", cmd: "salvage_gimbal" }, { l: "Center", cmd: "salvage_center" }, { l: "Flight", cmd: "flight_mode" }],
        B: [{ l: "Mod L", cmd: "salvage_mod_left" }, { l: "Mod R", cmd: "salvage_mod_right" }, { l: "Menu", next: 1 }, { l: "Mod focus", cmd: "salvage_mod_focused" }, { l: "Mod struct", cmd: "salvage_mod_structural" }],
        L: L(),
        G: G()
      },
      // Scanning operator mode (user 2026-12-20): the ship set (OSB) with as few changes as possible (user's request), so
      // most buttons do the same job in both. Changed: ATC -> Night vis (light amplification, lit from
      // flight.settings.flight_light_amplification); Dock / Port lock -> scan focus up / down with a FOCUS call-out
      // between them (outlined, like LASER: the stream has no focus level); Stgr / Xfrm -> Scan / Ping.
      // Not on a button: Hail (v_target_hail, "hail" in config.json) and Flight (leave the mode in the game).
      SCANNING: {
        T: [{ l: "Flt rdy", k: "flt", cmd: "flight_ready" }, { l: "Pwr all", k: "pwr", cmd: "pwr_all" }, { l: "Exit seat", cmd: "exit_seat" }, { l: "Accept", cmd: "accept" }, { l: "Night vis", k: "nv", cmd: "night_vision" }],
        R: [{ l: "Gear", k: "gear", cmd: "gear" }, { l: "VTOL", k: "vtol", cmd: "vtol" }, { l: "Focus up", g: "up", cmd: "scan_focus_up" }, { l: "Focus down", g: "dn", cmd: "scan_focus_down" }, { l: "Doors", k: "doors", cmd: "doors" }],
        B: [{ l: "Scan", cmd: "scan" }, { l: "Ping", cmd: "ping" }, { l: "Menu", next: 1 }, { l: "Quantum", k: "qdrive", cmd: "quantum" }, { l: "Mode", mm: 1, cmd: "master_mode" }],
        L: L(),
        G: G()
      },
      // Turret operator mode (user 2026-12-20): the ship set with as few changes as possible. Changed: ATC -> Night vis
      // (lit from the turret frame's light_amplification in a manned turret); Dock -> Gimbal (lock / free, lit while
      // locked); Port lock -> Lead/lag (pips, lit while lag). Stgr stays where it is.
      TURRET: {
        T: [{ l: "Flt rdy", k: "flt", cmd: "flight_ready" }, { l: "Pwr all", k: "pwr", cmd: "pwr_all" }, { l: "Exit seat", cmd: "exit_seat" }, { l: "Accept", cmd: "accept" }, { l: "Night vis", k: "nv", cmd: "night_vision" }],
        R: [{ l: "Gear", k: "gear", cmd: "gear" }, { l: "VTOL", k: "vtol", cmd: "vtol" }, { l: "Gimbal", k: "gimbal", cmd: "gimbal" }, { l: "Lead/lag", k: "lag", cmd: "pips" }, { l: "Doors", k: "doors", cmd: "doors" }],
        B: [{ l: "Stgr", k: "stgr", cmd: "stgr" }, { l: "Xfrm", k: "xfrm", cmd: "xfrm" }, { l: "Menu", next: 1 }, { l: "Quantum", k: "qdrive", cmd: "quantum" }, { l: "Mode", mm: 1, cmd: "master_mode" }],
        L: L(),
        G: G()
      },
      // Ground vehicles (seated in a vehicle of type "ground"): no gear, VTOL, docking, ATC or transformation.
      // Same positions as OSB, so each physical button keeps its gamepad index and keyboard key; the power arrows are the same.
      // Engine = power the vehicle on / off (the ship's Flight ready). Horn is momentary; Brake is the parking brake.
      GROUND: {
        T: [{ l: "Engine", k: "flt", cmd: "engine" }, { l: "Pwr all", k: "pwr", cmd: "pwr_all" }, { l: "Exit seat", cmd: "exit_seat" }, { l: "Accept", cmd: "accept" }, { l: "Horn", cmd: "horn" }],
        R: [{ l: "Lights", k: "lights", cmd: "lights" }, { l: "Doors", k: "doors", cmd: "doors" }, { l: "Lock", k: "lock", cmd: "door_lock" }, { l: "Brake", k: "brake", cmd: "parking_brake" }, { l: "Cruise", k: "cruise", cmd: "cruise" }],
        B: [{ l: "Cam", cmd: "camera" }, { l: "Map", cmd: "map" }, { l: "Menu", next: 1 }, { l: "Repair", cmd: "repair" }, { l: "Xtr1", cmd: "xtr1" }],
        L: L(),
        G: G()
      }
    };
  }

  // Every button in one list, in ORDER. Each button gets .e (its edge).
  function flattenButtons(order, osb) {
    var all = [];
    order.forEach(function (e) {
      (osb[e] || []).forEach(function (o) { o.e = e; all.push(o); });
    });
    return all;
  }

  // Gamepad API index -> position in the flattened button list.
  // padNum holds the physical button numbers from the AMPCD map; the API counts from 0, the map from `base`.
  function buildPadMap(order, osb, padNum, base) {
    var map = {}, problems = [], pos = 0;
    order.forEach(function (e) {
      var btns = osb[e] || [], nums = padNum[e] || [];
      if (nums.length !== btns.length) problems.push("Edge " + e + " has " + btns.length + " buttons but " + nums.length + " button numbers.");
      btns.forEach(function (o, i) {
        var n = nums[i];
        if (typeof n === "number") {
          var idx = n - base;
          if (idx < 0) problems.push("Button number " + n + " (" + o.l + ") is below the base of " + base + ".");
          else if (map[idx] !== undefined) problems.push("Button number " + n + " is used twice.");
          else map[idx] = pos;
        }
        pos++;
      });
    });
    return { map: map, problems: problems };
  }

  // ---- Telemetry merge: copy a partial update into the state. Objects merge, everything else (arrays too) replaces.
  function unsafeKey(k) { return k === "__proto__" || k === "constructor" || k === "prototype"; }
  function isPlainObject(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  // Complementary colour of a hex colour ("#4fd1e8" -> its opposite hue), kept bright enough for the dark screen.
  function complement(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return "#ff9f43";
    var n = parseInt(m[1], 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min, h = 0, sat = 0;
    if (d) {
      sat = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    h = (h + 180 + 360) % 360; sat = Math.max(sat, 0.6); l = Math.min(0.72, Math.max(0.6, l));
    var c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs((h / 60) % 2 - 1)), o = l - c / 2, rgb;
    rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return "#" + rgb.map(function (v) { return ("0" + Math.round((v + o) * 255).toString(16)).slice(-2); }).join("");
  }
  // Operator-mode pages are limited to the ships that can do the job (config "opShips", user 2026-12-20): true when
  // the ship's name or class name contains one of the listed words, ignoring case, spaces and punctuation
  // ("MOLE" matches "Argo MOLE Carbon Edition" and "ARGO_MOLE"). No list for the mode: every ship.
  function opShipOk(mode, ship, lists) {
    var list = lists && lists[mode];
    if (!Array.isArray(list)) return true;
    var norm = function (t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
    var hay = norm(ship && ship.name) + "|" + norm(ship && ship.className);
    return list.some(function (w) { var n = norm(w); return n && hay.indexOf(n) >= 0; });
  }

  // The ship's name without its manufacturer, for the screen (user 2026-12-25): "Consolidated Outland Nomad" -> "Nomad".
  // S.ship.name keeps the game's full name, which the theme and the outline lookup use.
  var MAKER = /^(?:roberts space industries|rsi|aegis(?: dynamics)?|anvil(?: aerospace)?|drake(?: interplanetary)?|musashi industrial (?:and|&) starflight concern|misc|origin(?: jumpworks)?|crusader(?: industries)?|mirai|argo(?: astronautics)?|esperia|consolidated outland|c\.? ?o\.?|cnou|kruger(?: intergalactic)?|gatac(?: manufacture)?|aopoa|banu|grey['\u2019]?s market|tumbril(?: land systems)?|greycat(?: industrial)?)[\s_]+(?=\S)/i;
  function shipLabel(name) { return String(name || "").trim().replace(MAKER, ""); }

  function merge(a, b) {
    if (!isPlainObject(b)) return a;
    Object.keys(b).forEach(function (k) {
      if (unsafeKey(k)) return;
      if (isPlainObject(b[k])) {
        if (!isPlainObject(a[k])) a[k] = {};
        merge(a[k], b[k]);
      } else {
        a[k] = b[k];
      }
    });
    return a;
  }

  // ---- Themes. themes[0] is the default. A theme matches when its `match` pattern is found in the text (any case).
  function themeFor(themes, text) {
    text = String(text || "");
    for (var i = 1; i < themes.length; i++) {
      var m = themes[i].match;
      if (!m) continue;
      try { if (new RegExp(m, "i").test(text)) return themes[i]; } catch (e) { /* bad pattern: skip it */ }
    }
    return themes[0];
  }

  // ---- Two-button chords.
  function findChord(chords, a, b) {
    for (var i = 0; i < chords.length; i++) {
      var k = chords[i].k;
      if ((k[0] === a.l && k[1] === b.l) || (k[0] === b.l && k[1] === a.l)) return chords[i];
    }
    return null;
  }
  function inChord(chords, o) {
    for (var i = 0; i < chords.length; i++) if (chords[i].k.indexOf(o.l) >= 0) return true;
    return false;
  }
  // Chord labels that don't match any button (likely typos in the config file).
  function validateChords(chords, labels) {
    var problems = [];
    chords.forEach(function (c, i) {
      c.k.forEach(function (l) {
        if (labels.indexOf(l) < 0) problems.push("Chord " + (i + 1) + " uses \"" + l + "\", which is not a button label.");
      });
    });
    return problems;
  }

  // All button input goes through input(o). Buttons that are part of a chord wait chordMs for a partner;
  // every other button fires at once. opts: chords, chordMs, onPress(o), onChord(chord), isBlocked().
  function createChordInput(opts) {
    var chords = opts.chords || [], ms = opts.chordMs;
    var blocked = opts.isBlocked || function () { return false; };
    var setT = opts.setTimeout || function (f, t) { return setTimeout(f, t); };
    var clearT = opts.clearTimeout || function (h) { clearTimeout(h); };
    var pend = null;

    function flush() {
      if (!pend) return;
      clearT(pend.t);
      var o = pend.o;
      pend = null;
      opts.onPress(o);
    }
    function input(o) {
      if (blocked()) return;
      if (pend) {
        var c = findChord(chords, pend.o, o);
        if (c) { clearT(pend.t); pend = null; opts.onChord(c); return; }
        flush();
      }
      if (inChord(chords, o)) { pend = { o: o, t: setT(flush, ms) }; return; }
      opts.onPress(o);
    }
    return { input: input, flush: flush, pending: function () { return pend ? pend.o : null; } };
  }

  // ---- Display mode from the player's locomotion state (S.actor.locomotion, set by the telemetry adapter).
  // "foot" = on-foot page, "eva" = EVA page, anything else (seated, or not known yet) = the ship pages.
  // Seated in a ground vehicle, gravlev or boat also uses the ship pages for now; they get their own pages later.
  function modeFor(actor) {
    var l = actor && actor.locomotion;
    return l === "foot" ? "foot" : l === "eva" ? "eva" : "ship";
  }

  // Button set for a mode, fitted to the ship set's button positions, so every physical button keeps its place
  // (and its gamepad index and keyboard key). Missing positions become blank buttons; extra entries are dropped.
  // table: {T: [{l, cmd}], R: [...], ...}; shape: the ship OSB.
  function fitButtons(table, shape, order) {
    var out = {};
    table = table || {};
    order.forEach(function (e) {
      var src = table[e] || [], n = (shape[e] || []).length;
      out[e] = [];
      for (var i = 0; i < n; i++) {
        var b = src[i];
        out[e].push(b && b.l ? { l: String(b.l), cmd: b.cmd } : { l: "", blank: 1 });
      }
    });
    return out;
  }

  // Is this gamepad the AMPCD? device = text to look for in the controller's name (any case); empty = accept every controller.
  function padMatches(id, device) {
    if (!device) return true;
    return String(id || "").toLowerCase().indexOf(String(device).toLowerCase()) >= 0;
  }

  // ---- Hit and missile alerts.
  // Annunciator state (from the adapter: "nominal", "off", "minor_on", "minor_flashing", "major_on", "major_flashing")
  // -> 0 (not lit), 1 (minor) or 2 (major).
  function annLevel(s) {
    s = String(s || "");
    return s.indexOf("major") === 0 ? 2 : s.indexOf("minor") === 0 ? 1 : 0;
  }
  // What the alerts watch, taken from the state S.
  function alertInputs(S) {
    var ann = (S.ship && S.ship.ann) || {};
    return {
      hit: annLevel(ann.hit), misl: annLevel(ann.misl),
      shipHealth: S.ship && typeof S.ship.health === "number" ? S.ship.health : null,
      actorHealth: S.actor && S.actor.vitals && typeof S.actor.vitals.health === "number" ? S.actor.vitals.health : null
    };
  }
  // Compare two alertInputs. hit: 0 (no hit), 1 or 2 (major) when damage arrived since prev:
  // the HIT annunciator lit up or got worse, or ship or player health dropped. missile: 0, 1 or 2 while MISL is lit.
  function alertChanges(prev, cur) {
    var hit = 0;
    if (cur.hit > (prev ? prev.hit : 0)) hit = cur.hit;
    function dropped(a, b) { return a !== null && b !== null && b < a - 1e-6; }
    if (prev && (dropped(prev.shipHealth, cur.shipHealth) || dropped(prev.actorHealth, cur.actorHealth))) hit = Math.max(hit, cur.hit || 1);
    return { hit: hit, missile: cur.misl };
  }

  // ---- Flight indicators (IFCS flags). Each flag is {enabled, active} from the game.
  // "on" = enabled and active, "armed" = enabled but not active right now (e.g. G-Safe overridden by boost),
  // "off" = not enabled, "none" = no data. Exact meaning of enabled vs active to be confirmed with live data.
  function indState(av) {
    if (!av || typeof av !== "object") return "none";
    if (av.enabled && av.active) return "on";
    if (av.enabled) return "armed";
    return "off";
  }

  // ---- Clock text: 12-hour without AM/PM, or 24-hour with a leading zero.
  function clockText(d, h24) {
    var h = d.getHours(), m = d.getMinutes();
    if (!h24) h = h % 12 || 12;
    return (h24 && h < 10 ? "0" : "") + h + ":" + ("0" + m).slice(-2);
  }

  return {
    defaultButtons: defaultButtons,
    opShipOk: opShipOk, shipLabel: shipLabel,
    flattenButtons: flattenButtons,
    buildPadMap: buildPadMap,
    merge: merge, complement: complement,
    themeFor: themeFor,
    findChord: findChord,
    inChord: inChord,
    validateChords: validateChords,
    createChordInput: createChordInput,
    clockText: clockText,
    modeFor: modeFor,
    padMatches: padMatches,
    annLevel: annLevel,
    indState: indState,
    alertInputs: alertInputs,
    alertChanges: alertChanges,
    fitButtons: fitButtons
  };
});
