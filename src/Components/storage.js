// Unified persistence shim.
//
// In the packaged desktop app (Electron) this reads/writes a PRIVATE JSON
// file in the OS user-data directory via the preload bridge — so data
// survives page refreshes and app reinstalls and never leaks into the in-app
// file system or over HTTP.
//
// In a plain browser (e.g. `npm start` without Electron) it transparently
// falls back to localStorage, keeping web development working.
//
// The API mirrors localStorage (string in, string|null out) so call sites are
// a drop-in replacement: getItem / setItem / removeItem.
const bridge =
  typeof window !== "undefined" && window.desktop && window.desktop.store;

// True when persistence is backed by the private userData file rather than
// the browser's localStorage. Handy for diagnostics / future sync UI.
export const isFileBacked = Boolean(bridge);

export const getItem = (key) =>
  bridge ? bridge.get(key) : localStorage.getItem(key);

export const setItem = (key, value) => {
  if (bridge) bridge.set(key, String(value));
  else localStorage.setItem(key, String(value));
};

export const removeItem = (key) => {
  if (bridge) bridge.remove(key);
  else localStorage.removeItem(key);
};
