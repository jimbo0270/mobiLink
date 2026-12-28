# mobiLink — Star Citizen MFD for the Moza AMPCD

> **Unofficial fan project.** mobiLink is independent. It is not made, endorsed or supported by
> Roberts Space Industries (RSI) or Cloud Imperium Games (CIG). Star Citizen is a trademark of
> Cloud Imperium Rights LLC.

mobiLink turns a **Moza AMPCD** (the 800 × 800 cockpit display with 20 buttons) into a live
multi-function display for Star Citizen. It reads the game's official local telemetry and shows it
full-screen on the AMPCD, with the screen labelling the buttons around its edge.

**▶ Watch the demo video on YouTube: https://youtu.be/8GomyIIYpko** (recorded with version 1, before the new Ship pages)

## What it does

- **A cockpit for every manufacturer (new in 2.0):** the Ship page is styled after each maker's own cockpit:
  Aegis, Anvil, Aopoa, Argo, Banu, Consolidated Outland, Crusader, Drake, Esperia, Gatac, Kruger, Mirai,
  MISC, Origin and RSI. Other makers keep the standard page.
- **Landing display (new in 2.0):** close to the ground, the new Ship pages show the distance to the ground in
  each maker's own style (from 500 ft, or 3,000 to 5,000 ft for makers of big ships). Drake shows height
  above ground on a counter instead.
- **Landing screen (new in 2.1):** with the landing gear down and below 3,000 ft (5,000 ft for MISC, Argo and Gatac), the
  Ship page shows only the landing: height, descent rate, speed, gear and the maker's landing graphic.
- **Ship pages:** hull and shields on the ship's outline (with a landing-gear mark), fuel, speed,
  altitude, air density, boost, G-meter, flight-assist indicators, quantum travel, location, weapons,
  countermeasures, power switches and warning lights.
- **Operator modes:** the screen switches by itself to a Mining, Salvage, Refuel, Scanning or Turret page,
  each with its own look and buttons, when your seat changes mode.
- **Contract page:** the tracked contract's title, objective, progress, time left and your wallet.
- **CrimeStat badge** and crew role on every page.
- **Ground vehicles:** their own page with a speedometer and heading strip, ready for when the game
  sends those readings (see Limitations).
- **On foot and EVA:** health, heart rate, oxygen, body temperature, hydration, nutrition, and
  environment hazards (temperature, atmosphere, radiation).
- **Alerts:** hit, incoming missile and radiation, shown as glows around the screen edge.
- **Buttons:** the AMPCD buttons can trigger game actions (landing gear, doors, quantum drive,
  emotes and so on) through the game's own telemetry interface.
- Each manufacturer gets its own colour theme and boot screen.
- **Imperial or metric (new in 2.1):** AMPCD button 23 switches between imperial (feet, ft/s, mph, °F) and the
  game's own metric units, on every page.
- **Quantum travel (new in 2.1):** the Quantum button pulses while the drive calibrates and lights up when it is
  ready; during the jump the Ship page shows time to arrival, distance, destination and fuel.

## Limitations

- Shows only what the game's telemetry sends. There is no ammo, weapon heat, target or position
  data, and power is on/off only (no pip levels).
- Ground vehicles send no speed, heading, hull or fuel in the current game build, so the vehicle page's
  speedometer and heading don't work yet. mobiLink recognises the vehicle from your seat.
- No mining, salvage or refuel readings are sent (no laser power, rock data or fuel transfer), so those
  pages show the ship's own data, and mining-head power can't be controlled.
- Some readings (for example radiation) have no documented unit yet, so their warning levels are
  best guesses.
- The game can change or remove telemetry fields in any patch, which may break parts of the display.
- Windows only, built and tested with one AMPCD. Provided as is, with no promise of support or updates.

## How it uses your data

- mobiLink connects only to the game on **your own PC** (`127.0.0.1`, port 2942). It sends nothing
  over the internet and collects nothing.
- To connect, it reads the telemetry passphrase the game saves in your Star Citizen profile
  (`attributes.xml`). The passphrase stays on your PC.
- It sends a game action **only when you press a button**. The display never triggers anything by itself.
- It saves only its own settings (`config.json`) and which screen it runs on. The optional
  `npm run probe` tool writes a log of telemetry values to `app/data/` on your PC; delete it any time.

## Requirements

- Windows 10 or 11, a Moza AMPCD (Windows display scaling for it set to **100%**).
- Star Citizen 5.0 or later, with telemetry switched on in the game:
  **Options > FOIP** (at the bottom): **Game Telemetry** on, and **Game Telemetry Actions** on if
  you want the buttons to control the game. Keep Local Services Access on **Local Only**.

## Install

1. Download **`mobiLink-Setup-<version>.exe`** from the [latest release](../../releases/latest) and run it.
2. Windows may show **"Windows protected your PC"**, because mobiLink isn't code-signed (signing
   certificates cost money). Click **More info**, then **Run anyway**.
3. Choose where to install (no administrator rights needed). The installer adds mobiLink to the Start
   menu and the desktop, and to **Settings > Apps** for uninstalling.
4. Start **mobiLink**. It opens full-screen on the AMPCD by itself (it finds the 800 × 800 screen),
   shows simulated data until the game connects, then switches to live data.

Settings (`config.json`) are in the install folder under `resources\app`. Reinstalling or updating
replaces them with the defaults.

## Run from the source code (optional)

For developers. Needs [Node.js](https://nodejs.org) (the LTS version). In PowerShell, inside the `app` folder:

```
npm install
npm start
```

`npm install` is needed once. `npm start` opens mobiLink full-screen on the AMPCD (it finds the
800 × 800 screen by itself). To try it without the game: `npx electron . --mock`.
See `app/README.md` for settings and the other commands.

The six power arrows on the left are meant to be bound in the game's own keybindings
(power increase / decrease for weapons, engines and shields), because the game offers no action for them.

**Many controllers, vJoy or HidHide:** mobiLink reads the AMPCD's buttons straight from the device, so it
works however many other controllers (real or vJoy) are connected (since 1.0.1). If you hide your real
controllers from the game with **HidHide**, add mobiLink to HidHide's **Applications** list
(`mobiLink.exe` in the install folder), or mobiLink can't see the AMPCD's buttons either.

## Support and privacy contact

Please report problems, questions and privacy concerns on this project's GitHub page,
under **Issues**.

## Licences

- `proto-cig/` holds unchanged copies of CIG's telemetry schema (`api.proto`, `types.proto`) from the
  Star Citizen SDK. They are covered by the **Star Citizen Developer Terms and Licence** in
  `proto-cig/LICENSE` (free, non-commercial, Star Citizen only). Anyone who receives them takes their
  licence directly from RSI.
- The fonts in `app/renderer/fonts/` belong to their authors and are free fonts under the **SIL Open Font License**
  (Yellowtail: **Apache License 2.0**). Each font's licence file is beside it.
- mobiLink is free. It has no fees, adverts or paid features.
- **Everything else in this project** (the mobiLink code, design and ship outlines) is
  Copyright © 2026 the mobiLink author. **All rights reserved.** You are welcome to download and use
  mobiLink for your own Star Citizen setup, but please do not modify it or redistribute modified
  versions. This does not limit anyone's rights to CIG's files under CIG's own licence.

## Roadmap

- Pages for hover (gravlev) vehicles.
