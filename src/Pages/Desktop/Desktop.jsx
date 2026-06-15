import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { APPS, findApp, DEFAULT_INSTALLED_IDS } from "../../Components/apps";
import { WALLPAPERS } from "../../Components/desktopData";
import Window from "../../Components/Window/Window";
import Taskbar from "../../Components/Taskbar/Taskbar";
import * as storage from "../../Components/storage";
import { columnCapacity, placeIcons, slotToXY } from "./iconLayout";
import "./desktop.css";

// Desktop-icon layout metrics. The icon's own size is measured from the DOM
// (so it honours whatever the stylesheet / browser zoom produces); only the
// gaps, margin, and reserved taskbar space are fixed here. These mirror
// desktop.css — keep them in sync if the stylesheet changes.
const ICON_MARGIN = 24;       // .icons inset from the top-left corner
const ICON_ROW_GAP = 6;       // vertical gap between icons within a column
const ICON_COL_GAP = 10;      // horizontal gap between columns
const TASKBAR_HEIGHT = 48;    // bottom taskbar the icons must not sit under
const ICON_BOTTOM_PAD = 12;   // breathing room above the taskbar
// Sensible defaults used for the very first paint, before a real icon has been
// measured. Replaced by measured values on the first layout effect.
const FALLBACK_ICON_W = 106;
const FALLBACK_ICON_H = 96;

// User preferences persisted across reloads (clock format, time zone).
const PREFS_KEY = "desktop:prefs";
const DEFAULT_PREFS = { clock24h: false, timeZone: "system" };

// The set of installed app ids, persisted so installs survive reloads.
const INSTALLED_KEY = "desktop:installed";

// Per-app last-used window size, persisted so an app reopens at the size the
// user last left it rather than a fixed default.
const SIZES_KEY = "desktop:windowSizes";
const DEFAULT_SIZE = { w: 420, h: 320 };

const loadSizes = () => {
  try {
    const raw = storage.getItem(SIZES_KEY);
    const map = raw ? JSON.parse(raw) : null;
    return map && typeof map === "object" ? map : {};
  } catch {
    return {};
  }
};

const loadPrefs = () => {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(storage.getItem(PREFS_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};

// Read the persisted install list, falling back to a fresh-install default.
// Unknown ids (e.g. an app removed from the catalog) and missing core apps
// are reconciled so the list always stays valid.
const loadInstalled = () => {
  let ids;
  try {
    const raw = storage.getItem(INSTALLED_KEY);
    ids = raw ? JSON.parse(raw) : null;
  } catch {
    ids = null;
  }
  if (!Array.isArray(ids)) ids = [...DEFAULT_INSTALLED_IDS];
  // Keep only known apps, and force core apps to always be present.
  const known = ids.filter((id) => findApp(id));
  for (const app of APPS) {
    if (app.core && !known.includes(app.id)) known.push(app.id);
  }
  return known;
};

const Desktop = () => {
  const [time, setTime] = useState(() => new Date());
  const [startOpen, setStartOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [wallpaperPicker, setWallpaperPicker] = useState(false);
  const [wallpaper, setWallpaper] = useState(WALLPAPERS[0]);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [installed, setInstalled] = useState(loadInstalled);
  const [windowSizes, setWindowSizes] = useState(loadSizes);
  const [windows, setWindows] = useState([]);
  // Monotonic counter giving every opened window a unique instance key, so the
  // same app can have several independent windows open at once.
  const seqRef = useRef(0);

  // Icon-layout measurement: the desktop element (for its usable height) and a
  // single rendered icon (for its real border-box size). Both feed the
  // column-wrap math below and are re-read whenever the desktop resizes.
  const desktopRef = useRef(null);
  const firstIconRef = useRef(null);
  const [desktopHeight, setDesktopHeight] = useState(0);
  const [iconSize, setIconSize] = useState({
    w: FALLBACK_ICON_W,
    h: FALLBACK_ICON_H,
  });

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    storage.setItem(INSTALLED_KEY, JSON.stringify(installed));
  }, [installed]);

  useEffect(() => {
    storage.setItem(SIZES_KEY, JSON.stringify(windowSizes));
  }, [windowSizes]);

  // Measure the desktop's usable height and a real icon's rendered size, and
  // keep them current as the window/container resizes (covers both screen-
  // resolution changes and any container resize). `installed` is in the deps
  // so adding/removing an app re-measures too, since the first icon may change.
  useLayoutEffect(() => {
    const el = desktopRef.current;
    if (!el) return;
    const measure = () => {
      setDesktopHeight(el.clientHeight);
      const node = firstIconRef.current;
      if (node) {
        const r = node.getBoundingClientRect();
        if (r.width && r.height) {
          // Round to avoid sub-pixel churn re-triggering renders endlessly.
          setIconSize({ w: Math.round(r.width), h: Math.round(r.height) });
        }
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [installed]);

  const setPref = (key, value) => setPrefs((p) => ({ ...p, [key]: value }));

  const isInstalled = (id) => installed.includes(id);

  // Install an app from the catalog. Returns true if it was newly installed,
  // false if the id is unknown or the app is already installed.
  const installApp = (id) => {
    const app = findApp(id);
    if (!app || app.hidden || installed.includes(id)) return false;
    setInstalled((prev) => (prev.includes(id) ? prev : [...prev, id]));
    return true;
  };

  // Uninstall an app and close any open window it has. Core apps (and unknown
  // / not-installed ids) cannot be removed. Returns true on success.
  const removeApp = (id) => {
    const app = findApp(id);
    if (!app || app.core || !installed.includes(id)) return false;
    setInstalled((prev) => prev.filter((x) => x !== id));
    setWindows((prev) => prev.filter((w) => w.appId !== id));
    return true;
  };

  const openApp = (id, payload) => {
    // Don't launch apps that aren't installed (or don't exist).
    if (!findApp(id) || !installed.includes(id)) return;
    setStartOpen(false);
    setContextMenu(null);
    // Linux-style: every launch spawns a new window stacked over the previous
    // ones (cascade), rather than re-focusing a single per-app instance.
    const key = `${id}-${(seqRef.current += 1)}`;
    setWindows((prev) => {
      // Cascade each new window by a fixed step, wrapping so it never marches
      // off-screen no matter how many are open.
      const offset = (prev.length % 10) * 28;
      return [
        ...prev,
        {
          key,
          appId: id,
          payload,
          position: { x: 240 + offset, y: 100 + offset },
          // Reopen at the size the user last left this app, if we have it.
          size: { ...DEFAULT_SIZE, ...windowSizes[id] },
          maximized: false,
          minimized: false,
        },
      ];
    });
  };

  // The apps that are actually installed (in catalog order).
  const installedApps = APPS.filter((a) => installed.includes(a.id));

  // Shared system context handed to each application. `openApp` lets one app
  // launch another (e.g. File Explorer opening a file in TextPad); `catalog`
  // + install/remove power the Settings store and the Terminal `apt` command.
  const system = {
    apps: installedApps,
    catalog: APPS,
    isInstalled,
    installApp,
    removeApp,
    wallpaper,
    setWallpaper,
    openApp,
    prefs,
    setPref,
  };

  // Only installed, non-hidden apps appear as desktop icons / in the Start menu.
  const visibleApps = installedApps.filter((a) => !a.hidden);

  // --- DESKTOP ICON COLUMN-WRAP LAYOUT -------------------------------------
  // Usable vertical space = desktop height, minus the top inset where the icon
  // grid starts, minus the taskbar at the bottom and a little breathing room.
  const usableHeight = Math.max(
    0,
    desktopHeight - ICON_MARGIN - TASKBAR_HEIGHT - ICON_BOTTOM_PAD
  );
  // How many icons fit in one column, then assign each icon a column/row slot,
  // wrapping into a new column to the right once a column fills up.
  const perColumn = columnCapacity(usableHeight, iconSize.h, ICON_ROW_GAP);
  const iconSlots = placeIcons(visibleApps.length, perColumn);

  // Window helpers operate on the unique instance `key`, since several windows
  // can now share the same appId.
  const update = (key, patch) =>
    setWindows((prev) => prev.map((w) => (w.key === key ? { ...w, ...patch } : w)));

  const closeApp = (key) => setWindows((prev) => prev.filter((w) => w.key !== key));

  const focusApp = (key) =>
    setWindows((prev) => {
      const t = prev.find((w) => w.key === key);
      if (!t) return prev;
      return [...prev.filter((w) => w.key !== key), { ...t, minimized: false }];
    });

  const dismissOverlays = () => {
    if (startOpen) setStartOpen(false);
    if (contextMenu) setContextMenu(null);
  };

  return (
    <div
      ref={desktopRef}
      className="desktop"
      style={{ backgroundImage: `url(${wallpaper})` }}
      onClick={dismissOverlays}
      onContextMenu={(e) => {
        e.preventDefault();
        setStartOpen(false);
        setContextMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      {/* DESKTOP ICONS — absolutely positioned into wrapping columns. Each
          icon's slot ({col,row}) is converted to pixel coordinates so columns
          fill top-to-bottom and wrap rightward once full; nothing overflows
          below the desktop. */}
      <div className="icons">
        {visibleApps.map((app, i) => {
          const { x, y } = slotToXY(iconSlots[i], {
            iconWidth: iconSize.w,
            iconHeight: iconSize.h,
            colGap: ICON_COL_GAP,
            rowGap: ICON_ROW_GAP,
          });
          return (
            <button
              // Measure the first icon to drive the column math (see the layout
              // effect). All icons are positioned absolutely within `.icons`.
              ref={i === 0 ? firstIconRef : null}
              key={app.id}
              className="icon"
              style={{ position: "absolute", left: x, top: y }}
              onDoubleClick={() => openApp(app.id)}
              onContextMenu={(e) => {
                // Right-clicking an icon must not open the desktop menu —
                // that menu is only for empty desktop space.
                e.preventDefault();
                e.stopPropagation();
              }}
              title={`Open ${app.label}`}
            >
              <span className="icon-glyph">{app.icon}</span>
              <span className="icon-label">{app.label}</span>
            </button>
          );
        })}
      </div>

      {/* WINDOWS */}
      {windows.map((w, index) => {
        if (w.minimized) return null;
        const app = APPS.find((a) => a.id === w.appId);
        return (
          <Window
            key={w.key}
            win={w}
            app={app}
            payload={w.payload}
            system={system}
            zIndex={10 + index}
            onClose={() => closeApp(w.key)}
            onMin={() => update(w.key, { minimized: true })}
            onMax={() => update(w.key, { maximized: !w.maximized })}
            onFocus={() => focusApp(w.key)}
            onMove={(position) => update(w.key, { position })}
            onResize={(size) => {
              update(w.key, { size });
              // Remember this size so the app reopens at it next time.
              setWindowSizes((prev) => ({ ...prev, [w.appId]: size }));
            }}
          />
        );
      })}

      {/* DESKTOP CONTEXT MENU */}
      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="context-item" onClick={() => openApp("terminal")}>💻 Open Terminal</button>
          <button className="context-item" onClick={() => openApp("settings")}>⚙️ Settings</button>
          <div className="context-sep" />
          <button
            className="context-item"
            onClick={() => {
              setWallpaperPicker(true);
              setContextMenu(null);
            }}
          >
            🖼️ Change Wallpaper…
          </button>
        </div>
      )}

      {/* WALLPAPER PICKER */}
      {wallpaperPicker && (
        <div
          className="wp-backdrop"
          onClick={() => setWallpaperPicker(false)}
        >
          <div className="wp-picker" onClick={(e) => e.stopPropagation()}>
            <div className="wp-head">
              <span>Choose a wallpaper</span>
              <button className="wp-close" onClick={() => setWallpaperPicker(false)}>
                ✕
              </button>
            </div>
            <div className="wp-grid">
              {WALLPAPERS.map((wp) => (
                <button
                  key={wp}
                  className={`wp-thumb ${wp === wallpaper ? "selected" : ""}`}
                  style={{ backgroundImage: `url(${wp})` }}
                  onClick={() => {
                    setWallpaper(wp);
                    setWallpaperPicker(false);
                  }}
                  title="Set as wallpaper"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* START MENU */}
      {startOpen && (
        <div className="start-menu" onClick={(e) => e.stopPropagation()}>
          <div className="start-menu-header">All Programs</div>
          {visibleApps.map((app) => (
            <button key={app.id} className="start-menu-item" onClick={() => openApp(app.id)}>
              <span>{app.icon}</span> {app.label}
            </button>
          ))}
          <div className="context-sep" />
          <button
            className="start-menu-item power"
            onClick={() => window.location.reload()}
          >
            <span>⏻</span> Restart
          </button>
        </div>
      )}

      {/* TASKBAR */}
      <Taskbar
        apps={APPS}
        windows={windows}
        time={time}
        prefs={prefs}
        startOpen={startOpen}
        onToggleStart={() => {
          setContextMenu(null);
          setStartOpen((o) => !o);
        }}
        onFocus={focusApp}
        onMinimize={(id) => update(id, { minimized: true })}
        onClose={closeApp}
      />
    </div>
  );
};

export default Desktop;
