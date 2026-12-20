# Star Citizen MFD app

Run these commands in PowerShell, inside this `app` folder.

| Command | What it does |
|---|---|
| `npm install` | First time only: downloads Electron. |
| `npm start` | Opens the MFD full-screen on the AMPCD (the 800 x 800 screen). |
| `npm run windowed` | Opens it as an 800 x 800 window on your main screen, for testing. |
| `npm run pad` | Like `npm start`, but shows which button number each AMPCD press reports. |
| `npm run outlines` | Cleans the ship outlines in `Outlines` into `Outlines-clean`, and the ground vehicle outlines in `Outlines\Ground` into `Outlines-clean\Ground` (run after adding or changing an outline). |
| `npm run ships` | Rebuilds the ship list `data/outlines.json` from the spreadsheet (run after editing the spreadsheet). |
| `npm run probe` | Connects to the game's telemetry without the MFD window, prints a summary every 2 seconds, and saves real values to `data/telemetry-log.jsonl` and the game's action list to `data/actions.json`. Stop with Ctrl+C. |
| `npm test` | Runs the automatic tests. |
| `npm run release` | Builds a clean copy to publish in `release\mobiLink` (next to this folder): no telemetry log, no personal game folders, with CIG's licence and the public README (`tools/release-readme.md`). Run it again after each change, then publish with GitHub Desktop. |

To close the MFD, press Ctrl+C in the PowerShell window that started it.

## Settings: `config.json`

- `mock`: `true` shows simulated data. Live data comes with the gRPC client.
- `display.id`: leave as `null` to find the 800 x 800 screen automatically. To force a screen, copy its id from the "Displays found" list that `npm start` prints.
- `outlines.overrides`: if a ship shows "No outline for this ship", the app's PowerShell window prints the exact name the game used. Add it here with the spreadsheet variant (or outline) it should use, for example `{ "RSI_Zeus_CL": "Zeus Mk II CL" }`.
- Ground vehicles: their list is `data/ground-vehicles.json` (not the spreadsheet). Each entry is a name, the outline file in `Outlines\Ground` (without `.svg`), and the manufacturer, which picks the colours. Add a line there when you add a ground outline.
- `ground.speedMaxMph`: top of the ground vehicle speedometer, in miles per hour (120). Faster speeds still show the right number.
- `pad.device`: text in the AMPCD's controller name (`"AMPCD"`). Only that controller drives the MFD, so your stick and throttle can't press MFD buttons. Use `""` to accept every controller.
- `chordMs`: how long a power arrow waits for its partner before it counts as a single press.
- `chords`, `pad.buttons`, `pad.base`, `clock24h`, `themes`: as in the mockup. Colours are hex codes like `#4fd1e8`.
- `powerUp`: `true` plays the console power-up (typed boot lines, then a CRT-style line opening into the start-up screen) when the app opens. `false` skips it.
- `startupMs`: how long the mobiLink start-up screen plays when the app opens, in milliseconds (5000 = 5 s).
- `bootMs`: how long a ship boot screen plays (1500 = 1.5 s). A theme can have its own `bootMs` to override it; Drake has 2100.
- `footButtons`: the On-foot buttons (emotes), per edge in the same order as the ship buttons: `T` top and `B` bottom left to right, `R` right and `L` left top to bottom. `l` is the label, `cmd` the command name, which `actions` maps to a game action. Fewer than five on an edge leaves the rest blank.
- `actions`: which game action each button runs. Empty until we pick them from `ListTriggerableActions`.

If the file has a mistake, the app says what and where when it starts, instead of opening.

Keyboard stand-ins for the buttons, as in the mockup: `12345` top, `67890` right, `zxcvb` bottom, `qwert` left arrows, `y` GAIN-up arrow, `m` / `n` to preview manufacturer themes (`n` once from the start goes to the ground vehicles at the end of the list), `f` to step through Seated, On foot and EVA, `h` / `H` for a hit / major hit flash, `k` to step the missile warning through off, minor and major (all demo mode only).
