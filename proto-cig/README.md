# CIG's official telemetry schema

Unchanged copies of `api.proto` and `types.proto` (package `sc.game.telemetry.v1`) from Cloud Imperium Games'
StarDeck plugin, https://github.com/cig-oss/sc-stardeck-plugin (commit 8e7c47f, copied 2026-12-19), path
`crates/sc-telemetry-proto/proto/`. They match the Star Citizen SDK (https://github.com/cig-oss/starcitizen-sdk),
whose SDK_VERSION.md names game version Star Citizen Alpha 5.0.0.

These files are covered by the Star Citizen Developer Terms and Licence in `LICENSE` (free, non-commercial,
Star Citizen only). This MFD is an unofficial fan project, not made, endorsed or supported by CIG or RSI.

The MFD loads `sc/game/telemetry/v1/api.proto` (config.json "protoFile"); it imports `types.proto` from this
folder tree. To update after a game patch, copy both files from the SDK release that matches the game version.
