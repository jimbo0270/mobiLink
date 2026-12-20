// Chooses which screen the MFD opens on. Pure function, so it can be tested without Electron.
"use strict";

// Real pixel size. Electron reports size after Windows display scaling, so an 800 x 800 panel at 125% shows as 640 x 640.
function physicalSize(d) {
  const s = d.scaleFactor || 1;
  return { width: Math.round(d.size.width * s), height: Math.round(d.size.height * s) };
}

function matchesSize(d, want) {
  const p = physicalSize(d);
  return p.width === want.width && p.height === want.height;
}

// displays: from screen.getAllDisplays(). want: config.display ({id, width, height}). rememberedId: last display used.
// Order: the id set in config.json, then the display used last time, then the first display of the right size.
// Returns {display, reason}; display is null when nothing fits (the caller then falls back to a window).
function pickDisplay(displays, want, rememberedId) {
  if (want.id !== null && want.id !== undefined) {
    const d = displays.find((x) => x.id === want.id);
    if (d) return { display: d, reason: "config" };
  }
  if (rememberedId !== null && rememberedId !== undefined) {
    const d = displays.find((x) => x.id === rememberedId);
    if (d && matchesSize(d, want)) return { display: d, reason: "remembered" };
  }
  const d = displays.find((x) => matchesSize(x, want));
  if (d) return { display: d, reason: "size" };
  return { display: null, reason: "none" };
}

function describeDisplay(d) {
  const p = physicalSize(d);
  return `id ${d.id}: ${p.width} x ${p.height} px, scaling ${Math.round((d.scaleFactor || 1) * 100)}%, at ${d.bounds.x},${d.bounds.y}`;
}

module.exports = { pickDisplay, physicalSize, describeDisplay };
