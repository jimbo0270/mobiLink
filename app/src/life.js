// Death and respawn across responses (the adapter sees one response at a time).
// Live 2026-12-19 (LIVE 5.0): the death event arrived, but no respawn or spawn event did after respawning; the
// player was simply on foot again with health 100/100. So besides the events, health brings the player back:
// after a death, once health has been seen at 0 (or the actor frame is gone), the next response with health above 0
// counts as alive. Waiting for that 0 first keeps a stale health value just after the death from clearing it.
// While dead, changes in what the stream says about the player are logged, to learn what it sends.
"use strict";

function healthOf(resp) {
  const h = resp && resp.actor && resp.actor.vitals && resp.actor.vitals.health;
  return h && typeof h.current === "number" && typeof h.max === "number" && h.max > 0 ? h.current : null;
}

// step(partial, resp): partial is adapt(resp); its "dead" is set or corrected here. Returns partial.
function createLifeTracker(opts) {
  const log = (opts && opts.log) || (() => {});
  let dead = false, armed = false, last = "";
  return function step(partial, resp) {
    if (partial.dead === true && !dead) { dead = true; armed = false; last = ""; }
    else if (partial.dead === false) { if (dead) log("Player alive (respawn event or main menu): death screen off."); dead = false; return partial; }
    if (!dead) return partial;
    const h = healthOf(resp);
    const seen = `actor ${resp && resp.actor ? "yes" : "no"}, health ${h === null ? "-" : h}, locomotion ${resp && resp.actor && resp.actor.state ? resp.actor.state.locomotion : "-"}`;
    if (seen !== last) { log(`While dead: ${seen}`); last = seen; }
    if (!resp || !resp.actor || (h !== null && h <= 0)) armed = true;
    else if (armed && h !== null && h > 0) {
      dead = false; partial.dead = false;
      log("Player alive (health back above 0): death screen off.");
    }
    return partial;
  };
}

module.exports = { createLifeTracker, healthOf };
