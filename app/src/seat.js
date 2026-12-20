// ---- Vehicles known only by their seat ----
// Ground vehicles send no vehicle frame (seen live 2026-12-18); adapter.js then makes a ship from the seat name with
// `seat` set ("GRIN_MXC", "ANVL_Spartan") and every reading cleared. This decides what the screen gets:
//
// - A seat found in the ground vehicle list becomes that vehicle (name, manufacturer, type "ground"), but only after
//   the vehicle frame has been missing for delayMs in the same seat. Sitting in a ship, the seat is reported several
//   seconds before the ship's frame starts (the Zeus took over 4 s while its seat moved into place).
// - Any other seat (a ship, or a code in no list) never becomes a vehicle: the game sends ships' frames, so we wait.
// - While waiting, the screen gets a blank vehicle (no name, no type, no readings), so the last vehicle doesn't show.
//
// Codes the game uses that differ from the sale name (the MFC's seat says MXC) go in config.json
// "outlines.overrides", e.g. "GRIN_MXC": "MFC".
"use strict";

function createSeatVehicles({ findGround, delayMs = 4000, log = () => {}, now = Date.now }) {
  const cache = new Map(); // seat code -> {name, manufacturer} from the ground list, or null
  let cur = { code: "", since: 0 };

  function groundFor(code) {
    if (!cache.has(code)) {
      const hit = findGround(code);
      cache.set(code, hit ? { name: hit.variant, manufacturer: hit.manufacturer || "" } : null);
      log(hit ? `Seat "${code}" is the ground vehicle "${hit.variant}" (the game sends no vehicle data for it).`
        : `Seat "${code}" is not in the ground vehicle list, so it is taken as a ship: waiting for its data. If it is a ground vehicle, add it to data/ground-vehicles.json or "outlines.overrides".`);
    }
    return cache.get(code);
  }

  // Changes partial (from adapter.adapt) in place.
  return function step(partial) {
    const ship = partial.ship, code = ship && ship.seat;
    if (!code) { if (ship || partial.actor) cur = { code: "", since: 0 }; return partial; } // a vehicle frame, or not seated
    if (cur.code !== code) cur = { code, since: now() };
    const g = groundFor(code);
    if (g && now() - cur.since >= delayMs) Object.assign(ship, g, { type: "ground" });
    else Object.assign(ship, { name: "", className: "", manufacturer: "", type: "" });
    return partial;
  };
}

module.exports = { createSeatVehicles };
