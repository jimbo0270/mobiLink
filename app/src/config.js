// Loads and checks config.json. Any problem is reported in plain words, so the user can fix the file.
"use strict";
const fs = require("fs");

class ConfigError extends Error {}

const DEFAULT_THEME = { id: "default", match: "", label: "", acc: "#4fd1e8", ink: "#04070b", panel: "#0d141d", line: "#22303f", dim: "#6f8396", text: "#d8e4ee", warn: "#f2b441" };
const COLOURS = ["acc", "ink", "panel", "line", "dim", "text", "warn"];
const EDGES = ["T", "R", "B", "L", "G"];

// Used for anything the file leaves out.
const DEFAULTS = {
  mock: true,
  grpc: { address: "127.0.0.1:2942", tls: false, passphrase: "auto", gameDirs: [] },
  protoFile: "../proto-cig/sc/game/telemetry/v1/api.proto",
  display: { id: null, width: 800, height: 800 },
  window: { alwaysOnTop: false },
  clock24h: false,
  startup: true,
  powerUp: true,
  startupMs: 5000,
  bootMs: 1500,
  outlines: { dir: "../Outlines-clean", map: "data/outlines.json", groundDir: "../Outlines-clean/Ground", groundMap: "data/ground-vehicles.json", overrides: {} },
  ground: { speedMaxMph: 120 },
  chordMs: 80,
  chords: [],
  pad: { device: "AMPCD", base: 1, buttons: { T: [20, 19, 18, 17, 16], R: [15, 14, 13, 12, 11], B: [6, 7, 8, 9, 10], L: [1, 2, 3, 4, 5], G: [26] }, extra: {} },
  footButtons: {},
  actions: {},
  // Operator-mode pages only for these ships (2026-12-20): a ship gets a mode's page when its name or class name
  // contains one of the words (case, spaces and punctuation ignored). A mode left out here has no ship limit.
  // The Turret page doesn't use this: it shows whenever the game sends the turret frame (a manned turret seat).
  opShips: { mining: [], salvage: [], refuel: [] },
  themes: [DEFAULT_THEME]
};

function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

// Objects merge key by key; arrays and plain values from the file replace the default.
function withDefaults(def, val) {
  if (val === undefined) return structuredClone(def);
  if (isObj(def) && isObj(val)) {
    const out = {};
    for (const k of new Set([...Object.keys(def), ...Object.keys(val)])) out[k] = withDefaults(def[k], val[k]);
    return out;
  }
  return structuredClone(val);
}

function validate(c) {
  const p = [];
  const isInt = (v) => Number.isInteger(v);

  if (typeof c.mock !== "boolean") p.push('"mock" must be true or false.');
  if (typeof c.clock24h !== "boolean") p.push('"clock24h" must be true or false.');
  if (typeof c.startup !== "boolean") p.push('"startup" must be true or false.');
  if (typeof c.powerUp !== "boolean") p.push('"powerUp" must be true or false.');
  if (typeof c.startupMs !== "number" || c.startupMs < 500 || c.startupMs > 20000) p.push('"startupMs" must be a number of milliseconds from 500 to 20000.');
  if (typeof c.bootMs !== "number" || c.bootMs < 0 || c.bootMs > 10000) p.push('"bootMs" must be a number of milliseconds from 0 to 10000.');
  if (typeof c.grpc.address !== "string" || !/^[^:\s]+:\d{1,5}$/.test(c.grpc.address)) p.push('"grpc.address" must look like 127.0.0.1:2942.');
  if (typeof c.grpc.tls !== "boolean") p.push('"grpc.tls" must be true or false.');
  if (typeof c.grpc.passphrase !== "string" || c.grpc.passphrase.length > 128) p.push('"grpc.passphrase" must be "auto" (read it from the game profile) or the game\'s telemetry passphrase, up to 128 characters.');
  if (!Array.isArray(c.grpc.gameDirs) || !c.grpc.gameDirs.every((d) => typeof d === "string" && d)) p.push('"grpc.gameDirs" must be a list of game folders, like [ "C:/Program Files/Roberts Space Industries/StarCitizen/LIVE" ], or [ ].');
  if (typeof c.protoFile !== "string" || !c.protoFile) p.push('"protoFile" must be the path to the .proto file.');

  if (c.display.id !== null && !isInt(c.display.id)) p.push('"display.id" must be null (choose automatically) or a display id number.');
  if (!isInt(c.display.width) || c.display.width <= 0 || !isInt(c.display.height) || c.display.height <= 0) p.push('"display.width" and "display.height" must be whole numbers of pixels.');
  if (typeof c.window.alwaysOnTop !== "boolean") p.push('"window.alwaysOnTop" must be true or false.');

  if (typeof c.outlines.dir !== "string" || !c.outlines.dir) p.push('"outlines.dir" must be the path to the cleaned outline folder.');
  if (typeof c.outlines.map !== "string" || !c.outlines.map) p.push('"outlines.map" must be the path to outlines.json.');
  if (typeof c.outlines.groundDir !== "string" || !c.outlines.groundDir) p.push('"outlines.groundDir" must be the path to the cleaned ground vehicle outline folder.');
  if (typeof c.outlines.groundMap !== "string" || !c.outlines.groundMap) p.push('"outlines.groundMap" must be the path to ground-vehicles.json.');
  if (!isObj(c.ground) || typeof c.ground.speedMaxMph !== "number" || c.ground.speedMaxMph < 10 || c.ground.speedMaxMph > 1000) p.push('"ground.speedMaxMph" must be the top of the speedometer scale in miles per hour, from 10 to 1000.');
  if (!isObj(c.outlines.overrides) || !Object.values(c.outlines.overrides).every((v) => typeof v === "string" && v)) p.push('"outlines.overrides" must map ship names to variant or outline names, like { "RSI_Zeus_CL": "Zeus Mk II CL" }.');

  if (typeof c.chordMs !== "number" || c.chordMs < 0 || c.chordMs > 1000) p.push('"chordMs" must be a number of milliseconds from 0 to 1000.');
  if (!Array.isArray(c.chords)) p.push('"chords" must be a list.');
  else c.chords.forEach((ch, i) => {
    const n = `Chord ${i + 1}`;
    if (!isObj(ch)) { p.push(`${n} must be an object.`); return; }
    if (!Array.isArray(ch.k) || ch.k.length !== 2 || !ch.k.every((s) => typeof s === "string" && s)) p.push(`${n}: "k" must be two button labels, like ["Wpn up", "Wpn down"].`);
    else if (ch.k[0] === ch.k[1]) p.push(`${n}: the two buttons must be different.`);
    const doers = ["cmd", "go", "act"].filter((f) => ch[f] !== undefined);
    if (doers.length !== 1) p.push(`${n} must have exactly one of "cmd", "go" or "act".`);
    if (typeof ch.n !== "string" || !ch.n) p.push(`${n}: "n" (the on-screen message) must be text.`);
  });

  if (typeof c.pad.device !== "string") p.push('"pad.device" must be text found in the AMPCD\'s controller name, like "AMPCD" (or "" for every controller).');
  if (c.pad.base !== 0 && c.pad.base !== 1) p.push('"pad.base" must be 0 or 1.');
  // Extra buttons with no label (corner rockers etc.): {"21": "lights"}: button number -> command name.
  if (c.pad.extra !== undefined && (!isObj(c.pad.extra) || !Object.keys(c.pad.extra).every((k) => /^\d+$/.test(k) && typeof c.pad.extra[k] === "string")))
    p.push('"pad.extra" must map button numbers to command names, like { "21": "lights" }.');
  if (!isObj(c.pad.buttons)) p.push('"pad.buttons" must list button numbers for each edge.');
  else for (const e of EDGES) {
    const nums = c.pad.buttons[e];
    if (!Array.isArray(nums) || !nums.every((n) => isInt(n) && n >= 0)) p.push(`"pad.buttons.${e}" must be a list of button numbers.`);
  }

  if (!isObj(c.footButtons)) p.push('"footButtons" must list the On-foot buttons for each edge.');
  else for (const e of Object.keys(c.footButtons)) {
    const list = c.footButtons[e];
    if (!EDGES.includes(e)) { p.push(`"footButtons.${e}" is not an edge (use T, R, B, L or G).`); continue; }
    if (!Array.isArray(list)) { p.push(`"footButtons.${e}" must be a list.`); continue; }
    list.forEach((b, i) => {
      const n = `"footButtons.${e}" button ${i + 1}`;
      if (!isObj(b) || typeof b.l !== "string") p.push(`${n} must look like { "l": "Wave", "cmd": "emote_wave1" }.`);
      else if (b.l && (typeof b.cmd !== "string" || !/^[a-z0-9_]{1,64}$/i.test(b.cmd))) p.push(`${n}: "cmd" must be a name made of letters, numbers and _.`);
    });
  }

  if (!isObj(c.opShips) || !Object.values(c.opShips).every((l) => Array.isArray(l) && l.every((w) => typeof w === "string" && w.trim())))
    p.push('"opShips" must list ship names for each operator mode, like { "refuel": ["Starfarer"] }.');
  if (!isObj(c.actions)) p.push('"actions" must be an object (button command to game action).');
  else for (const [cmd, a] of Object.entries(c.actions)) {
    const ok = (typeof a === "string" && a) || (isObj(a) && typeof a.action === "string" && a.action && (a.holdMs === undefined || (isInt(a.holdMs) && a.holdMs > 0 && a.holdMs <= 10000)));
    if (!ok) p.push(`"actions.${cmd}" must be a game action name, "game" (bound in the game's own keybindings), or { "action": "name", "holdMs": 500 }.`);
  }

  if (!Array.isArray(c.themes) || c.themes.length === 0) p.push('"themes" must be a list with the default theme first.');
  else c.themes.forEach((t, i) => {
    const n = `Theme ${i + 1}${t && t.id ? ` ("${t.id}")` : ""}`;
    if (!isObj(t)) { p.push(`${n} must be an object.`); return; }
    if (typeof t.match !== "string") p.push(`${n}: "match" must be text.`);
    else { try { new RegExp(t.match, "i"); } catch { p.push(`${n}: "match" is not a valid pattern.`); } }
    if (t.bootMs !== undefined && (typeof t.bootMs !== "number" || t.bootMs < 0 || t.bootMs > 10000)) p.push(`${n}: "bootMs" must be a number of milliseconds from 0 to 10000.`);
    for (const k of COLOURS) {
      if (t[k] === undefined) { if (i === 0) p.push(`${n}: the default theme needs a "${k}" colour.`); continue; }
      if (typeof t[k] !== "string" || !/^#[0-9a-f]{6}$/i.test(t[k])) p.push(`${n}: "${k}" must be a colour like #4fd1e8.`);
    }
  });
  return p;
}

// Reads config.json (or the given file), fills in defaults and checks it. Throws ConfigError with a plain message.
function loadConfig(file) {
  let text;
  try { text = fs.readFileSync(file, "utf8"); }
  catch (e) { throw new ConfigError(`Can't open the settings file:\n${file}\n\n${e.code === "ENOENT" ? "The file is missing." : e.message}`); }

  let raw;
  try { raw = JSON.parse(text.replace(/^﻿/, "")); }
  catch (e) { throw new ConfigError(`The settings file has a typing mistake, so it can't be read:\n${file}\n\n${e.message}\n\nCheck for a missing comma, quote mark or bracket near that spot.`); }
  if (!isObj(raw)) throw new ConfigError(`The settings file must hold one { ... } object:\n${file}`);

  const config = withDefaults(DEFAULTS, raw);
  const problems = validate(config);
  if (problems.length) throw new ConfigError(`The settings file has ${problems.length} problem${problems.length > 1 ? "s" : ""}:\n${file}\n\n- ${problems.join("\n- ")}`);
  return config;
}

// The part of the settings the screen needs.
function rendererConfig(config, extra) {
  return { themes: config.themes, chords: config.chords, chordMs: config.chordMs, pad: config.pad, clock24h: config.clock24h, startup: config.startup, powerUp: config.powerUp, startupMs: config.startupMs, bootMs: config.bootMs, footButtons: config.footButtons, opShips: config.opShips, speedMaxMph: config.ground.speedMaxMph, mock: config.mock, ...extra };
}

module.exports = { loadConfig, rendererConfig, ConfigError, DEFAULTS };
