// Securely bridges a tiny, explicit API into the renderer. With
// contextIsolation on, the React app can call window.desktop.* without
// gaining full Node access.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  isDesktop: true,
  minimize: () => ipcRenderer.send("window:minimize"),
  maximize: () => ipcRenderer.send("window:maximize"),
  close: () => ipcRenderer.send("window:close"),

  // Private, file-backed persistent storage (userData dir). Mirrors the
  // localStorage string contract. Reads are synchronous to match how the
  // renderer initialises state.
  store: {
    get: (key) => ipcRenderer.sendSync("store:get", key),
    set: (key, value) => ipcRenderer.send("store:set", key, value),
    remove: (key) => ipcRenderer.send("store:remove", key),
  },
});
