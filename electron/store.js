// Persistent key/value store backed by a single JSON file in Electron's
// per-user app-data directory (e.g. %AppData%/WebOS on Windows, ~/Library/
// Application Support/WebOS on macOS). This is the app's PRIVATE storage:
//   • it is never served over HTTP (unlike anything under public/),
//   • it never appears in the in-app File Explorer / Terminal / Vix,
//   • yet it survives page refreshes AND app reinstalls.
//
// Values are opaque strings, matching the browser localStorage contract, so
// the renderer's storage shim (src/Components/storage.js) can swap between
// this and localStorage with no other code changes.
//
// A top-level `updatedAt` stamp and the snapshot/replace helpers exist so a
// future cross-device sync layer can push/pull this blob and resolve which
// copy is newer.
const { app } = require("electron");
const path = require("path");
const fs = require("fs");

const FILE = path.join(app.getPath("userData"), "webos-store.json");

let cache = null;

const load = () => {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf-8"));
    cache =
      parsed && typeof parsed === "object" && parsed.data
        ? parsed
        : { data: {}, updatedAt: 0 };
  } catch {
    // Missing/corrupt file → start empty.
    cache = { data: {}, updatedAt: 0 };
  }
  return cache;
};

const flush = () => {
  const c = load();
  c.updatedAt = Date.now();
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(c, null, 2), "utf-8");
  } catch (err) {
    console.error("[store] failed to persist:", err);
  }
};

module.exports = {
  filePath: FILE,

  get: (key) => {
    const v = load().data[key];
    return typeof v === "string" ? v : null;
  },
  set: (key, value) => {
    load().data[key] = String(value);
    flush();
  },
  remove: (key) => {
    delete load().data[key];
    flush();
  },

  // ---- sync helpers (used by the future cross-device layer) ----
  // A copy of the whole blob to upload, and a way to overwrite local state
  // with a newer copy pulled from a remote.
  snapshot: () => {
    const c = load();
    return { data: { ...c.data }, updatedAt: c.updatedAt };
  },
  replace: (incoming) => {
    cache = {
      data: { ...((incoming && incoming.data) || {}) },
      updatedAt: (incoming && incoming.updatedAt) || Date.now(),
    };
    flush();
  },
};
