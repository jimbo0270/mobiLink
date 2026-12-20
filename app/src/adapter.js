// ==== TELEMETRY ADAPTER ====
// Turns one TelemetryStreamResponse (as @grpc/proto-loader gives it) into a partial update of the screen state S.
// When the game changes a field, only this file should need to change.
//
// So far it covers: ship identity and type, and the player (actor) frame. The rest of the vehicle, weapons,
// game and events frames are added with the gRPC client.
//
// To confirm with live data (log real values first):
// - Gauge ranges. Health, oxygen, hunger and thirst arrive as {current, max}; we show current / max as a percent.
// - hunger and thirst: whether they count down (food left, shown as Nutrition / Hydration) or up (how hungry).
//   If they count up, set HUNGER_COUNTS_UP to true.
// - external_temperature is the environmental temperature in deg C (confirmed by the user); the screen converts it to deg F.
// - Units of gravity (g), pressure (atm), ambient_radiation_rate.
// - oxygen: whether it is the suit's oxygen supply or the body's oxygen level.
// - flight.instruments.speed: taken as metres per second (the ground page shows it in mph). Whether it can be negative
//   (reversing) is not known, so the size is used.
// - flight.instruments.heading: taken as degrees, 0 = north, clockwise. Could be radians or -180..180: check live values.
//   Also check that ground vehicles send flight.instruments at all.
"use strict";

const HUNGER_COUNTS_UP = false;

// Enum values can come as names ("ACTOR_LOCOMOTION_STATE_EVA") or numbers (2), depending on loader options.
const LOCOMOTION = { 1: "foot", 2: "eva", 3: "seated", ACTOR_LOCOMOTION_STATE_ON_FOOT: "foot", ACTOR_LOCOMOTION_STATE_EVA: "eva", ACTOR_LOCOMOTION_STATE_SEATED: "seated" };
const VEHICLE_TYPE = { 1: "spaceship", 2: "ground", 3: "gravlev", 4: "boat", VEHICLE_TYPE_SPACESHIP: "spaceship", VEHICLE_TYPE_GROUND: "ground", VEHICLE_TYPE_GRAVLEV: "gravlev", VEHICLE_TYPE_BOAT: "boat" };

const MASTER = { 1: "nav", 2: "scm", 3: "stealth", VEHICLE_MASTER_MODE_NAVIGATION: "nav", VEHICLE_MASTER_MODE_SCM: "scm", VEHICLE_MASTER_MODE_STEALTH: "stealth" };
const CREW = { ACTOR_CREW_ROLE_PILOT: "pilot", ACTOR_CREW_ROLE_GUNNER: "gunner", ACTOR_CREW_ROLE_CREW: "crew", 1: "pilot", 2: "gunner", 3: "crew" };
// Seat operator mode (enum names; the loader sends enums as strings).
const OPMODE = { ACTOR_OPERATOR_MODE_INACTIVE: "inactive", ACTOR_OPERATOR_MODE_FLIGHT: "flight", ACTOR_OPERATOR_MODE_COMBAT: "combat",
  ACTOR_OPERATOR_MODE_TURRET: "turret", ACTOR_OPERATOR_MODE_MISSILE: "missile", ACTOR_OPERATOR_MODE_SCANNING: "scanning",
  ACTOR_OPERATOR_MODE_MINING: "mining", ACTOR_OPERATOR_MODE_QUANTUM_NAVIGATION: "quantum", ACTOR_OPERATOR_MODE_REFUEL: "refuel", ACTOR_OPERATOR_MODE_SALVAGE: "salvage" };
const QT_NUM = { 1: "off", 2: "idle", 3: "aligning", 4: "traveling", 5: "cooldown" };
const ANNUNCIATORS = ["pwr", "wpn", "thr", "shld", "cool", "qdrv", "radr", "prox", "hit", "misl"];
const ANN_NUM = { 1: "nominal", 2: "off", 3: "minor_flashing", 4: "minor_on", 5: "major_flashing", 6: "major_on" };
function annState(v) { return typeof v === "number" ? ANN_NUM[v] || "" : String(v || "").replace(/^ANNUNCIATOR_STATE_/, "").toLowerCase().replace("unspecified", ""); }

const isNum = (v) => typeof v === "number" && isFinite(v);
const pct01 = (v) => Math.max(0, Math.min(100, v * 100));

// Shields -> {front, right, back, left} in percent. A face the ship doesn't have is null (the gauge leaves its
// arc out). faces[] order: Front, Back, Left, Right. 1 face = a bubble: every arc shows it. No faces: the
// overall level on every arc. Returns null when there is nothing to show.
function shieldFaces(sh) {
  const f = Array.isArray(sh.faces) ? sh.faces.map((v) => (isNum(v) ? pct01(v) : null)) : [];
  if (f.length >= 4) return { front: f[0], back: f[1], left: f[2], right: f[3] };
  if (f.length === 2) return { front: f[0], back: f[1], left: null, right: null };
  const one = f.length === 1 && f[0] !== null ? f[0] : isNum(sh.level) ? pct01(sh.level) : null;
  return one === null ? null : { front: one, right: one, back: one, left: one };
}
const has = (o, k) => o != null && o[k] !== undefined && o[k] !== null;

// Gauge {current, max} -> percent 0-100, or null when it can't be worked out.
function gaugePct(g) {
  if (!g || !isNum(g.current)) return null;
  if (!isNum(g.max) || g.max <= 0) return null;
  return Math.max(0, Math.min(100, (g.current / g.max) * 100));
}

function adaptActor(actor) {
  const out = {};
  const st = actor.state, v = actor.vitals, e = actor.environment;
  if (st && has(st, "locomotion")) out.locomotion = LOCOMOTION[st.locomotion] || "";
  if (st) {
    // Crew role (shown between the clock and Gear) and seat operator mode, both only set while seated (2026-12-20).
    out.crewRole = CREW[st.crew_role] || "";
    out.opMode = has(st, "operator_mode") ? OPMODE[st.operator_mode] || "" : "";
    out.uec = isNum(st.uec_balance) ? st.uec_balance : null;
    // Tracked contract (Contract page). Details only arrive when the revision changes: a response without them
    // sends nothing, so the last ones are kept. No tracked contract -> null.
    const tc = st.tracked_contract;
    if (!tc) out.contract = null;
    else if (tc.details) {
      const d = tc.details;
      out.contract = {
        revision: isNum(tc.revision) ? tc.revision : null, id: d.contract_id || "", title: d.title || "", giver: d.giver_name || "",
        objective: d.current_objective && d.current_objective.text || "",
        done: isNum(d.objectives_completed) ? d.objectives_completed : null, total: isNum(d.objectives_total) ? d.objectives_total : null,
        endsAt: isNum(d.ends_at_unix_ms) && d.ends_at_unix_ms > 0 ? d.ends_at_unix_ms : null
      };
    }
  }
  // Location (Navigation page): place names outermost first (system, star, planet, moon, local place), the law
  // jurisdiction as the HUD names it, and whether this is an armistice zone. Seen live 2026-12-18:
  // Stanton System > Stanton > ArcCorp > Area18.
  if (st && st.location) {
    const l = st.location;
    out.location = {
      path: (l.hierarchy || []).map(function (n) { return n && (n.display_name || n.id) || ""; }).filter(Boolean),
      jurisdiction: l.jurisdiction && (l.jurisdiction.display_name || l.jurisdiction.id) || "",
      armistice: !!l.armistice_zone
    };
  }
  if (v) {
    const vit = {};
    if (has(v, "health")) vit.health = gaugePct(v.health);
    if (has(v, "oxygen")) vit.oxygen = gaugePct(v.oxygen);
    if (has(v, "hunger")) { const p = gaugePct(v.hunger); vit.nutrition = p === null ? null : HUNGER_COUNTS_UP ? 100 - p : p; }
    if (has(v, "thirst")) { const p = gaugePct(v.thirst); vit.hydration = p === null ? null : HUNGER_COUNTS_UP ? 100 - p : p; }
    // Intoxication (2026-12-20): 0 sober, 1 mild, 2 intoxicated, 3 overdosed (CIG's schema). Not seen live yet.
    if (has(v, "intoxication_level")) vit.intox = isNum(v.intoxication_level) ? v.intoxication_level : null;
    if (has(v, "body_temperature")) vit.bodyTemp = isNum(v.body_temperature.current) ? v.body_temperature.current : null;
    if (isNum(v.heart_rate)) vit.heartRate = v.heart_rate;
    if (isNum(v.gravity)) vit.gravity = v.gravity;
    if (isNum(v.pressure)) vit.pressure = v.pressure;
    out.vitals = vit;
  }
  if (e) {
    const env = {};
    if (isNum(e.external_temperature)) env.temp = e.external_temperature;
    if (isNum(e.ambient_radiation_rate)) env.radiation = e.ambient_radiation_rate;
    if (typeof e.breathable_atmosphere === "boolean") env.breathable = e.breathable_atmosphere;
    out.env = env;
  }
  // Per-limb data: not in the stream yet. When it appears, map it here to
  // out.limbs = {head, torso, rightArm, leftArm, rightLeg, leftLeg}, each 0-100. The display is already built for it.
  return out;
}

function adaptVehicle(vehicle) {
  const s = vehicle.state;
  if (!s) return {};
  const ship = {};
  if (typeof s.name === "string") ship.name = s.name;
  if (typeof s.class_name === "string") ship.className = s.class_name;
  if (typeof s.manufacturer === "string") ship.manufacturer = s.manufacturer;
  if (has(s, "type")) ship.type = VEHICLE_TYPE[s.type] || "";
  // Flight indicators: IFCS flags ({enabled, active}) and master mode.
  const set = s.flight && s.flight.settings;
  if (set) {
    const av = (a) => (a ? { enabled: !!a.enabled, active: !!a.active } : null);
    ship.ifcs = {
      coupled: av(set.ifcs_coupled), gsafe: av(set.ifcs_g_safe), stability: av(set.ifcs_stability),
      gravComp: av(set.ifcs_gravity_compensation), esp: av(set.ifcs_esp), cruise: av(set.ifcs_cruise_mode),
      speedLimiter: av(set.ifcs_speed_limiter), proximity: av(set.ifcs_proximity_assist)
    };
  }
  // Instruments: speed (m/s) and heading (degrees, kept 0 to 360).
  const ins = s.flight && s.flight.instruments;
  if (ins) {
    if (isNum(ins.speed)) ship.speed = Math.abs(ins.speed);
    if (isNum(ins.heading)) ship.heading = ((ins.heading % 360) + 360) % 360;
    // Altitude (m above sea level) is only sent near a planet (CIG's schema), so a response with instruments but no
    // altitude clears it: the Ship page shows its altitude gauge only while there is a value.
    // radar_altitude (m above the terrain below) and vertical_speed_indicator (m/s, climb positive) are always sent.
    ship.altitude = isNum(ins.altitude) ? ins.altitude : null;
    ship.radarAlt = isNum(ins.radar_altitude) ? ins.radar_altitude : null;
    ship.vsi = isNum(ins.vertical_speed_indicator) ? ins.vertical_speed_indicator : null;
    // Air density (kg/m3, 1.2 at sea level, seen live), shown on the altitude gauge (2026-12-20).
    ship.density = isNum(ins.atmospheric_density) ? ins.atmospheric_density : null;
    // G-meter (2026-12-20): current G and the peak since the last v_ifcs_reset_gmeter_max (live: 1.0 / 40.7).
    const gm = ins.g_meter;
    ship.g = gm && isNum(gm.current) ? { current: gm.current, peak: isNum(gm.max) ? gm.max : null } : null;
  }
  if (s.flight && s.flight.state && typeof s.flight.state.is_landed === "boolean") ship.landed = s.flight.state.is_landed;
  // Landing gear for the mark on the hull gauge: "deployed", "deploying", "retracting", "retracted" ("" = unknown).
  if (s.flight && s.flight.state && has(s.flight.state, "gear")) ship.gear = gearState(s.flight.state.gear);
  // Systems page: all nine power switches (true / false).
  if (s.power) {
    const pw = {};
    for (const k of ["powerplants", "engines", "weapons", "shield_generators", "shield_emitters", "coolers", "life_support", "gravity_generators", "sensors"]) {
      pw[k] = typeof s.power[k] === "boolean" ? s.power[k] : null;
    }
    ship.power = pw;
  }
  if (s.master_mode) ship.master = { mode: MASTER[s.master_mode.mode] || "", spooled: !!s.master_mode.spooled };
  // Fuel: 0 to 1 in the stream (1 = full, seen live 2026-12-18) -> percent.
  if (ins) {
    if (isNum(ins.hydrogen_fuel)) ship.fuel = pct01(ins.hydrogen_fuel);
    if (isNum(ins.quantum_fuel)) ship.qfuel = pct01(ins.quantum_fuel);
    // Boost (afterburner), for the boost gauge on the Ship page (2026-12-20). CIG's schema: output (thrust) and
    // reserves 0 to 1 -> percent; critical = reserves too low, boost cuts out and can't restart until they refill.
    const b = ins.boost;
    ship.boost = b ? { engaged: !!b.engaged, output: isNum(b.output) ? pct01(b.output) : null,
      reserves: isNum(b.reserves) ? pct01(b.reserves) : null, critical: !!b.critical } : null;
  }
  // Raw health (optional, 5.0): 0 to 1, 1 = undamaged (seen live 2026-12-18). Kept raw for the hit alert
  // (it only looks for drops) and as a percent for the hull gauge.
  if (isNum(s.health)) { ship.health = s.health; ship.hull = pct01(s.health); }
  // Shields (5.0): level and faces[] are 0 to 1. Face order from CIG's documented schema (StarDeck / SDK,
  // 2026-12-19): Front, Back, Left, Right, with 1 (bubble), 2 (front/back) or 4 (quadrant) faces.
  if (s.shields) {
    const sh = shieldFaces(s.shields);
    if (sh) ship.shields = sh;
    if (Array.isArray(s.shields.faces)) ship.shieldFaces = s.shields.faces.filter(isNum).map(pct01);
  }
  // Quantum travel (5.0): "QUANTUM_TRAVEL_STATE_TRAVELING" -> "traveling" (off, idle, aligning, traveling, cooldown).
  // Live 2026-12-18 (L-21 Wolf, not in quantum): state OFF, spool and calibration 0. The Ship page hides the shield
  // arcs in every state but off, and draws a quantum animation round the ship while traveling.
  if (s.quantum_travel) {
    const q = s.quantum_travel;
    ship.qt = {
      state: typeof q.state === "number" ? QT_NUM[q.state] || "" : String(q.state || "").replace(/^QUANTUM_TRAVEL_STATE_/, "").toLowerCase().replace("unspecified", ""),
      spool: isNum(q.spool_ratio) ? q.spool_ratio : null,
      calibration: isNum(q.calibration_ratio) ? q.calibration_ratio : null,
      // Navigation page. Destination: only while aligning or traveling to a named place; ETA (s) and distance left (m):
      // only while traveling. Missing means none, so each is cleared rather than kept.
      dest: q.destination && q.destination.display_name ? q.destination.display_name : null,
      eta: isNum(q.eta_seconds) ? q.eta_seconds : null,
      dist: isNum(q.remaining_distance_m) ? q.remaining_distance_m : null
    };
  }
  // Annunciators: "ANNUNCIATOR_STATE_MAJOR_FLASHING" -> "major_flashing". Used for the hit and missile alerts.
  if (s.annunciators) {
    const ann = {};
    for (const k of ANNUNCIATORS) if (has(s.annunciators, k)) ann[k] = annState(s.annunciators[k]);
    ship.ann = ann;
  }
  return ship;
}

// ---- Weapons frame -> S.wpn (Weapons page) ----
// Present while the player has weapon controls. Live 2026-12-18/19: weapons[].name is the internal item name
// ("AMRS_LaserCannon_S4_902136619805": maker code, type, size, instance id), preset_name can be empty,
// countermeasures [{type DECOY, amount 25}, {type NOISE, amount 10}].
const WPN_SETTINGS = [["gimbalsLocked", "gimbals_locked"], ["staggered", "staggered_fire"], ["precision", "precision_lines"],
  ["lagPips", "use_lag_pips"], ["singlePip", "use_single_pips"], ["fadingPips", "use_fading_pips"],
  ["magnified", "magnified_ui"], ["fallbackConv", "fallback_convergence_distance"]];
function adaptWeapons(w) {
  const out = {
    preset: typeof w.preset_name === "string" ? w.preset_name : "",
    presetIndex: isNum(w.preset_index) ? w.preset_index : null,
    weapons: (w.weapons || []).map(function (x) {
      return { name: String(x.name || ""), powered: !!x.is_powered, ready: !!x.ready_to_fire, inPreset: x.contained_in_preset !== false };
    }),
    cm: { decoy: null, noise: null },
    settings: {}
  };
  for (const c of w.countermeasures || []) {
    const t = String(c.type);
    const k = /DECOY$|^1$/.test(t) ? "decoy" : /NOISE$|^2$/.test(t) ? "noise" : null;
    if (k && isNum(c.amount)) out.cm[k] = (out.cm[k] || 0) + c.amount;
  }
  const st = w.settings || {};
  for (const [k, f] of WPN_SETTINGS) out.settings[k] = typeof st[f] === "boolean" ? st[f] : null;
  return out;
}

// ---- Button states (S.sys: 1 = the label shows "on", in reverse type) ----
// Live 2026-12-18 (Zeus Mk II CL): flight.state.gear "VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED" (vtol and
// transformation left out: the ship has neither), lights_enabled false, doors {open_state "DOOR_OPEN_STATE_CLOSED",
// lock_state "DOOR_LOCK_STATE_UNLOCKED"}, power {powerplants, engines, weapons, coolers, sensors, shield_generators ...}
// as true/false. Gear, VTOL and transformation count as on while deployed or deploying. A field the game leaves out
// leaves the button as it was. Flt rdy, Seat, ATC and Dock have no source yet.
const DEPLOY = { 1: 0, 2: 1, 3: 1, 4: 0 };
function deployed(v) {
  if (typeof v === "number") return v in DEPLOY ? DEPLOY[v] : null;
  const t = String(v || "").replace(/^VEHICLE_COMPONENT_DEPLOYMENT_STATE_/, "");
  return t === "DEPLOYED" || t === "DEPLOYING" ? 1 : t === "RETRACTED" || t === "RETRACTING" ? 0 : null;
}
const GEAR = { 1: "retracted", 2: "deploying", 3: "deployed", 4: "retracting" };
function gearState(v) {
  if (typeof v === "number") return GEAR[v] || "";
  const t = String(v || "").replace(/^VEHICLE_COMPONENT_DEPLOYMENT_STATE_/, "").toLowerCase();
  return ["retracted", "deploying", "deployed", "retracting"].indexOf(t) >= 0 ? t : "";
}
function adaptSys(vehicle) {
  const s = vehicle && vehicle.state, sys = {};
  if (!s) return sys;
  const fs = s.flight && s.flight.state;
  if (fs) {
    for (const [k, f] of [["gear", "gear"], ["vtol", "vtol"], ["xfrm", "transformation"]]) {
      const d = has(fs, f) ? deployed(fs[f]) : null;
      if (d !== null) sys[k] = d;
    }
  }
  if (typeof s.lights_enabled === "boolean") sys.lights = s.lights_enabled ? 1 : 0;
  // Night vis button (Scanning set, 2026-12-20): lit while light amplification is on (CIG's schema:
  // flight.settings.flight_light_amplification). Not yet seen live.
  const fset = s.flight && s.flight.settings;
  if (fset && typeof fset.flight_light_amplification === "boolean") sys.nv = fset.flight_light_amplification ? 1 : 0;
  if (s.doors) {
    const o = String(s.doors.open_state), l = String(s.doors.lock_state);
    if (/OPENED$|^1$/.test(o)) sys.doors = 1; else if (/CLOSED$|^2$/.test(o)) sys.doors = 0;
    if (/LOCKED$|^2$/.test(l) && !/UNLOCKED$/.test(l)) sys.lock = 1; else if (/UNLOCKED$|^1$/.test(l)) sys.lock = 0;
  }
  // Quantum button (user 2026-12-19): lit while the drive is aligning or traveling.
  if (s.quantum_travel) {
    const q = String(s.quantum_travel.state);
    sys.qdrive = /ALIGNING$|TRAVELING$|^[34]$/.test(q) ? 1 : 0;
  }
  const p = s.power;
  if (p) {
    for (const [k, f] of [["pwr", "powerplants"], ["eng", "engines"], ["wpn", "weapons"], ["shd", "shield_generators"], ["cool", "coolers"], ["radar", "sensors"]]) {
      if (typeof p[f] === "boolean") sys[k] = p[f] ? 1 : 0;
    }
    // Flt rdy (user 2026-12-19): lit only while both the power plant and the engines are on.
    if (typeof p.powerplants === "boolean" && typeof p.engines === "boolean") sys.flt = p.powerplants && p.engines ? 1 : 0;
  }
  return sys;
}

// ---- Ground vehicles: no vehicle frame (seen live 2026-12-18, build 5.0.205.26720) ----
// Seated in a Greycat MFC and an Anvil Auxilia, the game sent vehicle: null the whole time (ships send it in every
// response). The actor's seat_name still names the vehicle: "GRIN_MXC_SCItem_SeatDashboard_Pilot_902051080808",
// "ANVL_Spartan_SCItem_Seat_Driver_902049962024". So when seated with no vehicle frame, the vehicle is taken from
// the seat name, and every reading is cleared to "no data". main.js looks the code up in the vehicle lists and fills
// in the name, manufacturer and type. When CIG start sending the frame for ground vehicles, this stops being used.

// "GRIN_MXC_SCItem_SeatDashboard_Pilot_902051080808" -> "GRIN_MXC": the words before "SCItem" / "Seat..." or the id.
function seatVehicle(seat) {
  const words = [];
  for (const w of String(seat || "").split("_")) {
    if (!w || /^(scitem|seat)/i.test(w) || /^\d+$/.test(w)) break;
    words.push(w);
  }
  return words.join("_");
}

// A vehicle known only by its seat: identity from the seat code, every reading cleared (merge keeps old values
// unless they are overwritten, so each one is set to null or empty here).
function seatOnlyShip(code) {
  const ann = {};
  for (const k of ANNUNCIATORS) ann[k] = "";
  const ifcs = {};
  for (const k of ["coupled", "gsafe", "stability", "gravComp", "esp", "cruise", "speedLimiter", "proximity"]) ifcs[k] = null;
  return {
    seat: code, name: code.split("_").slice(1).join(" ") || code, className: code, manufacturer: "", type: "ground",
    speed: null, heading: null, altitude: null, radarAlt: null, vsi: null, density: null, g: null, boost: null, hull: null, health: null, fuel: null, qfuel: null, shields: null, shieldFaces: [],
    master: { mode: "", spooled: false }, qt: { state: "", spool: null, calibration: null, dest: null, eta: null, dist: null }, landed: null, gear: "", power: null, ifcs, ann
  };
}

// One stream response -> partial state. Frames the response leaves out are left out here too.
// ---- Death (death screen, user 2026-12-19) ----
// The events frame reports one-off events: ACTOR_DEAD, then ACTOR_RESPAWN / ACTOR_SPAWN. Returns true (dead),
// false (alive again) or null (nothing new in this response, keep what we had). The last event in a response wins.
// Health at 0 also counts as dead (the MFD may have started while the player was dead), but health alone never
// clears it: only a respawn or spawn event does, or the game going back to its front-end menu.
// Not yet seen live: what the stream sends while dead (actor frame present? health 0?).
const EVENT = { 1: "spawn", 2: "dead", 3: "enter_seat", 4: "leave_seat", 5: "respawn", 6: "downed" };
function eventName(t) { return typeof t === "number" ? EVENT[t] || "" : String(t || "").replace(/^GAME_EVENT_TYPE_ACTOR_/, "").toLowerCase(); }
function deathState(resp) {
  let dead = null;
  const evs = resp.events && Array.isArray(resp.events.events) ? resp.events.events : [];
  for (const e of evs) {
    const n = eventName(e && e.type);
    if (n === "dead") dead = true; else if (n === "respawn" || n === "spawn") dead = false;
  }
  if (dead !== null) return dead;
  const h = resp.actor && resp.actor.vitals && resp.actor.vitals.health;
  if (h && isNum(h.current) && isNum(h.max) && h.max > 0 && h.current <= 0) return true;
  const g = resp.game && resp.game.state;
  if (g !== undefined && g !== null && /FRONT_END$|^1$/.test(String(g))) return false;
  return null;
}

// ---- Diagnostics page: game.debug -> out.debug (2026-12-20) ----
// Sent in every game frame while Debug Info is on in the game (Options > FOIP), refreshed about once a second.
// A game frame without it -> null (the page says how to turn it on). Network and server parts are missing until
// connected / reported, and GPU time and VRAM when the renderer reports none: those read as null ("--").
function adaptDebug(d) {
  const n = (v) => (isNum(v) ? v : null), net = d.network || {}, sv = d.server || {}, vr = d.vram || {};
  const ut = d.universe_time_unix_ms, um = isNum(ut) ? ut : typeof ut === "string" && /^\d+$/.test(ut) ? Number(ut) : null;
  return {
    fps: n(d.fps), frameMs: n(d.frame_time_ms), mainMs: n(d.main_thread_ms), renderMs: n(d.render_thread_ms), gpuMs: d.gpu_ms === undefined ? null : n(d.gpu_ms),
    vramUsed: d.vram ? n(vr.used_mb) : null, vramBudget: d.vram ? n(vr.budget_mb) : null,
    ping: d.network ? n(net.ping_ms) : null, loss: d.network ? n(net.packet_loss_percent) : null,
    kbpsIn: d.network && isNum(net.bits_per_second_in) ? net.bits_per_second_in / 1000 : null,
    kbpsOut: d.network && isNum(net.bits_per_second_out) ? net.bits_per_second_out / 1000 : null,
    serverFps: d.server ? n(sv.fps) : null, serverMinMs: d.server ? n(sv.min_frame_time_ms) : null, serverMaxMs: d.server ? n(sv.max_frame_time_ms) : null,
    hitches: d.server ? n(sv.hitch_count) : null, shard: d.shard_name || d.shard_id || "", universeMs: um
  };
}

function adapt(resp) {
  const out = {};
  if (!resp || typeof resp !== "object") return out;
  const dead = deathState(resp);
  if (dead !== null) out.dead = dead;
  if (resp.actor) out.actor = adaptActor(resp.actor);
  if (resp.vehicle) {
    out.ship = adaptVehicle(resp.vehicle);
    const sys = adaptSys(resp.vehicle);
    if (Object.keys(sys).length) out.sys = sys;
  } else if (out.actor && out.actor.locomotion === "seated") {
    const code = seatVehicle(resp.actor.state && resp.actor.state.seat_name);
    if (code) out.ship = seatOnlyShip(code);
  }
  // CrimeStat badge (bottom-right corner, every page; 2026-12-20): actor.state.crime_stat, 0 to 5 as the HUD shows it.
  // The game frame comes in every response (CIG's schema), so a response with it but no actor frame (main menu,
  // respawn screen) -> null, and the badge hides.
  const st = resp.actor && resp.actor.state;
  if (resp.actor) out.crime = st && isNum(st.crime_stat) ? Math.max(0, Math.min(5, Math.round(st.crime_stat))) : null;
  else if (resp.game) out.crime = null;
  // Stick shaker (user 2026-12-20: shake the screen a little): force_feedback.stick_shaker, 0 to 1 (CIG: warning of
  // an approaching stall or dangerous flight condition). No frame in a response with the game frame -> 0.
  const ff = resp.force_feedback;
  if (ff && isNum(ff.stick_shaker)) out.shaker = Math.max(0, Math.min(1, ff.stick_shaker));
  else if (resp.game) out.shaker = 0;
  if (resp.game) out.debug = resp.game.debug ? adaptDebug(resp.game.debug) : null;
  // Weapons page: the weapons frame, or none while in a vehicle seat without weapon controls.
  if (resp.weapons) out.wpn = adaptWeapons(resp.weapons);
  else if (resp.vehicle) out.wpn = null;
  // Stgr button (2026-12-19): lit while staggered fire is on (weapons.settings.staggered_fire).
  const ws = resp.weapons && resp.weapons.settings;
  if (ws && typeof ws.staggered_fire === "boolean") out.sys = Object.assign(out.sys || {}, { stgr: ws.staggered_fire ? 1 : 0 });
  // Turret buttons (2026-12-20, not yet seen live): Gimbal lit while gimbals are locked; Lead/lag lit while the pips
  // are set to lag. Night vis in a turret: the turret frame's light_amplification (sent only while in a manned turret);
  // it replaces the ship's flight setting for that response.
  if (ws && typeof ws.gimbals_locked === "boolean") out.sys = Object.assign(out.sys || {}, { gimbal: ws.gimbals_locked ? 1 : 0 });
  if (ws && typeof ws.use_lag_pips === "boolean") out.sys = Object.assign(out.sys || {}, { lag: ws.use_lag_pips ? 1 : 0 });
  // Turret page (user 2026-12-20): only while the player is in a manned turret, which is when the game sends the turret
  // frame. Any response with a vehicle or actor frame but no turret frame means not in a turret.
  if (resp.turret) out.inTurret = true; else if (resp.vehicle || resp.actor) out.inTurret = false;
  if (resp.turret && typeof resp.turret.light_amplification === "boolean") out.sys = Object.assign(out.sys || {}, { nv: resp.turret.light_amplification ? 1 : 0 });
  return out;
}

module.exports = { adapt, adaptDebug, adaptWeapons, deathState, eventName, shieldFaces, adaptActor, adaptVehicle, adaptSys, gaugePct, seatVehicle, seatOnlyShip, HUNGER_COUNTS_UP };
