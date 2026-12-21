// The only bridge between the screen and the main process. The screen gets these functions and nothing else.
"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mfd", {
  getConfig: () => ipcRenderer.invoke("get-config"),
  getShip: (name, className, type) => ipcRenderer.invoke("get-ship", String(name || ""), String(className || ""), String(type || "")),
  send: (cmd) => ipcRenderer.send("command", String(cmd)),
  onTelemetry: (fn) => { ipcRenderer.on("telemetry", (_e, data) => fn(data)); },
  onNotice: (fn) => { ipcRenderer.on("notice", (_e, n) => fn(n)); },  // short message to show, e.g. a failed game action
  onLink: (fn) => { ipcRenderer.on("link", (_e, s) => fn(s)); },       // connection to the game: {connected, message}
  hidRequest: () => ipcRenderer.send("hid-request")                     // ask main to open the AMPCD through WebHID (needs a "user gesture")
});
