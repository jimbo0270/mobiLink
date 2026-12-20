// Builds a clean copy of the project to publish (npm run release), in "release/mobiLink" beside the app folder.
// The folder is emptied and rebuilt each run (keeping its .git history). Your working project is not changed.
//
// Included: the app (code, tests, tools, ship lists), CIG's schema with its LICENSE (proto-cig), the outlines (originals and cleaned)
// and the outline spreadsheet, a README for the published project (tools/release-readme.md) and a .gitignore.
// Left out: node_modules, your telemetry log (it holds your player name and locations), the old proto generator
// (sc_make_proto-main, GPL) and the protos it generated from your game, your notes (CLAUDE.md, Pickup.txt),
// the prototype page and the concept picture. config.json is copied with your game folders removed.
"use strict";
const fs = require("fs");
const path = require("path");

const APP = path.resolve(__dirname, "..");
const ROOT = path.resolve(APP, "..");
const OUT = path.join(ROOT, "release", "mobiLink");

// Never copied, wherever they are.
const SKIP = new Set(["node_modules", ".DS_Store", "telemetry-log.jsonl"]);
const skip = (name) => SKIP.has(name) || name.startsWith("._") || name.endsWith(".bak");

function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const n of fs.readdirSync(src)) if (!skip(n)) copy(path.join(src, n), path.join(dst, n));
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

// Safety: only ever empty the release folder itself.
if (path.basename(OUT) !== "mobiLink" || path.basename(path.dirname(OUT)) !== "release") throw new Error("Unexpected release folder: " + OUT);
// Emptied each run, except ".git": once the folder is published with GitHub Desktop, its history must survive a rebuild.
fs.mkdirSync(OUT, { recursive: true });
for (const n of fs.readdirSync(OUT)) if (n !== ".git") fs.rmSync(path.join(OUT, n), { recursive: true, force: true });

// The app, minus generated or personal files.
for (const n of ["package.json", "package-lock.json", "README.md", "src", "renderer", "tools", "test", "build"]) copy(path.join(APP, n), path.join(OUT, "app", n));
for (const n of ["outlines.json", "ground-vehicles.json", "actions.json"]) {
  const f = path.join(APP, "data", n);
  if (fs.existsSync(f)) copy(f, path.join(OUT, "app", "data", n));
}
// Settings without your game folders (the app still finds the game from the running game and the RSI default folders).
const cfgText = fs.readFileSync(path.join(APP, "config.json"), "utf8");
const cfg = JSON.parse(cfgText);
if (cfg.grpc && typeof cfg.grpc.passphrase === "string" && cfg.grpc.passphrase !== "auto") {
  throw new Error('config.json has a typed-in passphrase. Set "grpc.passphrase" to "auto" before making a release.');
}
const clean = cfgText.replace(/"gameDirs"\s*:\s*\[[^\]]*\]/, '"gameDirs": []');
JSON.parse(clean); // still valid
fs.writeFileSync(path.join(OUT, "app", "config.json"), clean);

// CIG's schema with its licence, the outlines and the spreadsheet they are matched with.
copy(path.join(ROOT, "proto-cig"), path.join(OUT, "proto-cig"));
copy(path.join(ROOT, "Outlines"), path.join(OUT, "Outlines")); // the user's own outlines (npm run outlines cleans them)
copy(path.join(ROOT, "Outlines-clean"), path.join(OUT, "Outlines-clean"));
const sheet = path.join(ROOT, "Ship Variants and Manufacturers.xlsx");
if (fs.existsSync(sheet)) copy(sheet, path.join(OUT, "Ship Variants and Manufacturers.xlsx"));

// Published README and .gitignore.
copy(path.join(APP, "tools", "release-readme.md"), path.join(OUT, "README.md"));
fs.writeFileSync(path.join(OUT, ".gitignore"), "node_modules/\napp/data/telemetry-log.jsonl\n");
fs.rmSync(path.join(OUT, "app", "tools", "release-readme.md"), { force: true });

// Final check: nothing personal slipped through.
const bad = [];
(function scan(d) {
  for (const n of fs.readdirSync(d)) {
    const f = path.join(d, n);
    if (fs.statSync(f).isDirectory()) { scan(f); continue; }
    if (n === "telemetry-log.jsonl") bad.push(f);
    if (/\.(js|json|md|html|css|proto|txt)$/.test(n)) {
      const t = fs.readFileSync(f, "utf8");
      if (/S:[\\/]StarCitizen/i.test(t) || /player_name"\s*:\s*"[^"]/.test(t)) bad.push(f);
    }
  }
})(OUT);
if (bad.length) { console.error("Personal data found, release not ready:\n  " + bad.join("\n  ")); process.exit(1); }
console.log("Release folder ready: " + OUT);
