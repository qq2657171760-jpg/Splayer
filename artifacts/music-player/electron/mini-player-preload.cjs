"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("miniPlayerAPI", {
  action: (action) => ipcRenderer.send("mini-player-action", action),
  onState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on("mini-player-state", handler);
    return () => ipcRenderer.removeListener("mini-player-state", handler);
  },
});
