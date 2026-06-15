import React, { useEffect, useRef, useState } from "react";
import Tray from "./Tray";
import "./taskbar.css";

// Taskbar — start button, running-app buttons, and the system tray.
// Each app gets a single icon-only button no matter how many windows it has
// open; hovering an app with several windows reveals a flyout to pick between
// them. Right-clicking a single-window button opens a small close menu.
const Taskbar = ({
  apps,
  windows,
  time,
  prefs,
  startOpen,
  onToggleStart,
  onFocus,
  onMinimize,
  onClose,
}) => {
  const [menu, setMenu] = useState(null); // { x, id }
  const [flyout, setFlyout] = useState(null); // { appId, x }
  // Deferred-close timer so the pointer can travel from the button up into the
  // flyout without it vanishing in the gap.
  const closeTimer = useRef(null);

  // Dismiss the close-menu on any outside click.
  useEffect(() => {
    if (!menu) return;
    const dismiss = () => setMenu(null);
    window.addEventListener("click", dismiss);
    return () => window.removeEventListener("click", dismiss);
  }, [menu]);

  // Clear any pending flyout timer on unmount.
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // The frontmost, non-minimized window is the active one.
  const topKey = windows.length ? windows[windows.length - 1].key : null;

  // Group running windows by app, in order of first appearance, so each app
  // occupies one taskbar icon regardless of how many windows it has open.
  const groups = [];
  const byApp = new Map();
  for (const w of windows) {
    let g = byApp.get(w.appId);
    if (!g) {
      g = { appId: w.appId, app: apps.find((a) => a.id === w.appId), wins: [] };
      byApp.set(w.appId, g);
      groups.push(g);
    }
    g.wins.push(w);
  }

  const keepFlyout = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openFlyout = (appId, target) => {
    keepFlyout();
    setFlyout({ appId, x: target.getBoundingClientRect().left });
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setFlyout(null), 140);
  };

  // The hovered group, but only while it still has several windows — closing
  // windows down to one collapses the flyout automatically.
  const flyoutGroup =
    flyout && groups.find((g) => g.appId === flyout.appId);
  const showFlyout = flyoutGroup && flyoutGroup.wins.length > 1;

  return (
    <div className="taskbar">
      <button
        className={`start ${startOpen ? "active" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleStart();
        }}
        title="All Programs"
        aria-label="All Programs"
      >
        {/* Custom launcher mark for "build OS": a hexagon (the bolt/build
            motif) badged with a "b" monogram, replacing the Windows logo. */}
        <svg
          className="start-logo"
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          <polygon
            className="start-hex"
            points="23,12 17.5,21.5 6.5,21.5 1,12 6.5,2.5 17.5,2.5"
          />
          <text
            className="start-mono"
            x="12"
            y="12.5"
            textAnchor="middle"
            dominantBaseline="central"
          >
            b
          </text>
        </svg>
      </button>

      <div className="taskbar-windows">
        {groups.map((g) => {
          const multi = g.wins.length > 1;
          const active = g.wins.some((w) => !w.minimized && topKey === w.key);
          const allMin = g.wins.every((w) => w.minimized);
          // Top-most window of this app (last in window order).
          const lead = g.wins[g.wins.length - 1];
          return (
            <div
              key={g.appId}
              className="taskbar-group"
              onMouseEnter={(e) =>
                multi ? openFlyout(g.appId, e.currentTarget) : setFlyout(null)
              }
              onMouseLeave={() => multi && scheduleClose()}
            >
              <button
                className={`taskbar-window icon-only ${active ? "active" : ""} ${allMin ? "min" : ""} ${multi ? "multi" : ""}`}
                onClick={() =>
                  multi
                    ? onFocus(lead.key)
                    : active
                    ? onMinimize(lead.key)
                    : onFocus(lead.key)
                }
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  // Single-window apps get the quick close menu; multi-window
                  // apps are closed individually from the hover flyout.
                  if (!multi) setMenu({ x: e.clientX, id: lead.key });
                }}
                title={multi ? `${g.app.label} (${g.wins.length})` : g.app.label}
              >
                <span className="tw-icon">{g.app.icon}</span>
                {multi && <span className="tw-count">{g.wins.length}</span>}
              </button>
            </div>
          );
        })}
      </div>

      <div className="tray">
        <Tray time={time} prefs={prefs} />

        {/* Native window controls — only when running as a desktop app. */}
        {window.desktop?.isDesktop && (
          <div className="native-controls">
            <button
              className="native-btn"
              title="Minimize"
              onClick={() => window.desktop.minimize()}
            >
              ─
            </button>
            <button
              className="native-btn"
              title="Maximize"
              onClick={() => window.desktop.maximize()}
            >
              ▢
            </button>
            <button
              className="native-btn native-close"
              title="Close"
              onClick={() => window.desktop.close()}
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Hover flyout listing each open window of an app, to switch between or
          close them individually. Rendered at the taskbar level (not inside the
          clipped windows row) so it can pop above the bar. */}
      {showFlyout && (
        <div
          className="taskbar-flyout"
          style={{ left: flyout.x }}
          onMouseEnter={keepFlyout}
          onMouseLeave={scheduleClose}
        >
          {flyoutGroup.wins.map((w, i) => {
            const active = !w.minimized && topKey === w.key;
            return (
              <div key={w.key} className={`flyout-item ${active ? "active" : ""}`}>
                <button
                  className="flyout-pick"
                  onClick={() => {
                    onFocus(w.key);
                    setFlyout(null);
                  }}
                  title={`${flyoutGroup.app.label} ${i + 1}`}
                >
                  <span className="fi-icon">{flyoutGroup.app.icon}</span>
                  <span className="fi-label">
                    {flyoutGroup.app.label} {i + 1}
                    {w.minimized ? " (minimized)" : ""}
                  </span>
                </button>
                <button
                  className="flyout-close"
                  title="Close"
                  onClick={() => onClose(w.key)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Right-click "Close" menu for a running-window button. Anchored above
          the taskbar (it lives at the bottom of the screen) so the menu pops
          upward instead of falling off the bottom edge. */}
      {menu && (
        <div
          className="taskbar-menu"
          style={{ left: menu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="taskbar-menu-item"
            onClick={() => {
              onClose(menu.id);
              setMenu(null);
            }}
          >
            ✕ Close
          </button>
        </div>
      )}
    </div>
  );
};

export default Taskbar;
