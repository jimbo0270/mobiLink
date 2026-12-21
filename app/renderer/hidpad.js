/* AMPCD buttons read straight from the device (WebHID), not through the Gamepad API (2026-12-21).
   Why: Chromium's Gamepad API shows at most 4 controllers. With HidHide and vJoy the MFD can see six real
   controllers plus six vJoy devices, and the AMPCD dropped out of the four. WebHID opens the one device directly.

   The layout comes from the device's own report descriptor (WebHID gives it parsed, as collections with input
   reports and their items), so no byte positions are hard-coded. Button numbers are the HID button usages
   (usage page 9), which are the numbers in the user's button map (1-28) and match Gamepad index + 1.
   Pure functions, so the tests can check them. Loaded as window.MFDHidPad. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MFDHidPad = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var BUTTON_PAGE = 9;

  function page(u) { return (u >>> 16) & 0xffff; }

  // collections: HIDDevice.collections. Returns {reportId: [{bit, size, button} | {bit, size, array:true, min, logicalMin}]}.
  // Bits count from the first byte after the report id (what an inputreport event's data holds).
  function layout(collections) {
    var out = {};
    function walk(list) {
      (list || []).forEach(function (c) {
        (c.inputReports || []).forEach(function (r) {
          var id = r.reportId || 0, bit = 0, fields = out[id] || (out[id] = []);
          (r.items || []).forEach(function (it) {
            var size = it.reportSize || 0, count = it.reportCount || 0;
            var usages = it.usages || [], isRange = !!it.isRange;
            var lo = isRange ? it.usageMinimum : usages[0];
            if (!it.isConstant && lo != null && page(lo) === BUTTON_PAGE && size > 0) {
              if (it.isArray) {
                // Each field holds the index of a pressed button (rare on controllers, but valid HID).
                for (var a = 0; a < count; a++) fields.push({ bit: bit + a * size, size: size, array: true, min: lo & 0xffff, logicalMin: it.logicalMinimum || 0 });
              } else {
                for (var i = 0; i < count; i++) {
                  var u = isRange ? it.usageMinimum + i : usages[Math.min(i, usages.length - 1)];
                  if (isRange && u > it.usageMaximum) break;
                  fields.push({ bit: bit + i * size, size: size, button: u & 0xffff });
                }
              }
            }
            bit += size * count;
          });
        });
        walk(c.children);
      });
    }
    walk(collections);
    Object.keys(out).forEach(function (k) { if (!out[k].length) delete out[k]; });
    return out;
  }

  function readBits(bytes, bit, size) {
    var v = 0;
    for (var i = 0; i < size; i++) {
      var b = bit + i, byte = bytes[b >> 3];
      if (byte === undefined) return null;
      if ((byte >> (b & 7)) & 1) v |= 1 << i;
    }
    return v;
  }

  // fields: layout(...)[reportId]; bytes: Uint8Array of the report (without the id). Returns pressed button numbers.
  function pressed(fields, bytes) {
    var on = [];
    (fields || []).forEach(function (f) {
      var v = readBits(bytes, f.bit, f.size);
      if (v === null) return;
      if (f.array) { if (v >= f.logicalMin && v > 0) on.push(f.min + (v - f.logicalMin)); }
      else if (v) on.push(f.button);
    });
    return on;
  }

  // Button numbers in now but not in before (newly pressed).
  function newlyPressed(before, now) {
    var had = {};
    (before || []).forEach(function (n) { had[n] = true; });
    return now.filter(function (n) { return !had[n]; });
  }

  function hasButtons(collections) { return Object.keys(layout(collections)).length > 0; }

  return { layout: layout, pressed: pressed, newlyPressed: newlyPressed, hasButtons: hasButtons, BUTTON_PAGE: BUTTON_PAGE };
});
