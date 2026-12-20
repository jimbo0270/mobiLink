// Builds the Windows installer (npm run installer): mobiLink-Setup-<version>.exe in "installer" beside the app folder.
// It builds from the clean release copy (npm run release), never from this folder, so the user's own settings
// (game folders, passphrase) can't end up in it. Steps: release copy -> staging folder "build-installer" (no .git)
// -> npm install there -> electron-builder (settings under "build" in package.json). Per-user install, no admin
// rights, Start-menu and desktop shortcuts, uninstaller. Not code-signed: Windows SmartScreen warns on first run.
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const APP = path.join(__dirname, ".."), ROOT = path.join(APP, ".."), REL = path.join(ROOT, "release", "mobiLink");
const STAGE = path.join(ROOT, "build-installer"), OUT = path.join(ROOT, "installer");
const run = (cmd, cwd) => { console.log("> " + cmd); execSync(cmd, { cwd, stdio: "inherit" }); };

run("node tools/release.js", APP);
fs.rmSync(STAGE, { recursive: true, force: true });
fs.cpSync(REL, STAGE, { recursive: true, filter: (s) => path.basename(s) !== ".git" });
run("npm install --no-audit --no-fund", path.join(STAGE, "app"));
run("npx electron-builder --win --publish never", path.join(STAGE, "app"));
fs.mkdirSync(OUT, { recursive: true });
const ver = require(path.join(APP, "package.json")).version, name = "mobiLink-Setup-" + ver + ".exe";
fs.copyFileSync(path.join(STAGE, "dist", name), path.join(OUT, name));
console.log("\nInstaller ready: " + path.join(OUT, name));
