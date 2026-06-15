import React, { useState } from "react";
import { WALLPAPERS, TIME_ZONES, formatTime, formatDate } from "../desktopData";
import "./settings.css";

// Settings — a sidebar-navigated control panel for the desktop.
// Every pane reflects real, working state (wallpaper, installed apps, host
// info); there are no decorative toggles that do nothing.
const SECTIONS = [
  { id: "appearance", label: "Appearance", icon: "🎨" },
  { id: "datetime", label: "Date & time", icon: "🕒" },
  { id: "apps", label: "Apps", icon: "🧩" },
  { id: "about", label: "About", icon: "ℹ️" },
];

const Appearance = ({ system }) => (
  <section className="set-pane">
    <h2 className="set-title">Appearance</h2>
    <p className="set-sub">Choose a background for your desktop.</p>

    <div className="set-group">
      <div className="set-group-label">Wallpaper</div>
      <div className="wallpaper-grid">
        {WALLPAPERS.map((wp, i) => (
          <button
            key={wp}
            className={`wallpaper-swatch ${system.wallpaper === wp ? "active" : ""}`}
            style={{ backgroundImage: `url(${wp})` }}
            onClick={() => system.setWallpaper(wp)}
            title={`Wallpaper ${i + 1}`}
          >
            {system.wallpaper === wp && <span className="swatch-check">✓</span>}
          </button>
        ))}
      </div>
    </div>
  </section>
);

const DateTime = ({ system }) => {
  const prefs = system.prefs;
  const now = new Date();
  return (
    <section className="set-pane">
      <h2 className="set-title">Date &amp; time</h2>
      <p className="set-sub">Control how the taskbar clock is displayed.</p>

      <div className="set-group">
        <div className="set-group-label">Clock format</div>
        <div className="seg">
          <button
            className={`seg-btn ${!prefs.clock24h ? "active" : ""}`}
            onClick={() => system.setPref("clock24h", false)}
          >
            12-hour
          </button>
          <button
            className={`seg-btn ${prefs.clock24h ? "active" : ""}`}
            onClick={() => system.setPref("clock24h", true)}
          >
            24-hour
          </button>
        </div>
      </div>

      <div className="set-group">
        <div className="set-group-label">Time zone</div>
        <select
          className="set-select"
          value={prefs.timeZone}
          onChange={(e) => system.setPref("timeZone", e.target.value)}
        >
          {TIME_ZONES.map((z) => (
            <option key={z.id} value={z.id}>
              {z.label}
            </option>
          ))}
        </select>
      </div>

      <div className="set-group">
        <div className="set-group-label">Preview</div>
        <div className="clock-preview">
          <span className="clock-preview-time">{formatTime(now, prefs)}</span>
          <span className="clock-preview-date">{formatDate(now, prefs)}</span>
        </div>
      </div>
    </section>
  );
};

const Apps = ({ system }) => {
  // Show the whole catalog so apps can be installed and removed from here, the
  // GUI counterpart to `apt install` / `apt remove` in the Terminal.
  const catalog = (system.catalog || system.apps).filter((a) => !a.hidden);
  const installedCount = catalog.filter((a) => system.isInstalled(a.id)).length;
  return (
    <section className="set-pane">
      <h2 className="set-title">Apps</h2>
      <p className="set-sub">
        {installedCount} of {catalog.length} applications installed.
      </p>

      <div className="app-list">
        {catalog.map((app) => {
          const installed = system.isInstalled(app.id);
          return (
            <div className="app-row" key={app.id}>
              <span className="app-row-icon">{app.icon}</span>
              <div className="app-row-meta">
                <span className="app-row-name">
                  {app.label}
                  {app.core && <span className="app-row-tag">core</span>}
                </span>
                <span className="app-row-id">{app.id}</span>
              </div>
              {installed ? (
                <div className="app-row-actions">
                  <button className="app-open" onClick={() => system.openApp(app.id)}>
                    Open
                  </button>
                  {!app.core && (
                    <button
                      className="app-remove"
                      onClick={() => system.removeApp(app.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ) : (
                <button className="app-install" onClick={() => system.installApp(app.id)}>
                  Install
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

const About = ({ system }) => {
  const screenInfo = `${window.screen.width} × ${window.screen.height}`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "—";
  const rows = [
    ["Operating system", "WebOS 1.0"],
    ["Edition", window.desktop?.isDesktop ? "Desktop (Electron)" : "Web"],
    ["Signed-in user", "user"],
    ["Apps installed", String(system.apps.filter((a) => !a.hidden).length)],
    ["Display resolution", screenInfo],
    ["Processor cores", String(navigator.hardwareConcurrency || "—")],
    ["Language", navigator.language || "—"],
    ["Time zone", tz],
    ["Network", navigator.onLine ? "Online" : "Offline"],
  ];

  return (
    <section className="set-pane">
      <h2 className="set-title">About this PC</h2>

      <div className="about-hero">
        <span className="about-logo">🖥️</span>
        <div>
          <div className="about-name">WebOS 1.0</div>
          <div className="about-tag">A desktop environment in the browser</div>
        </div>
      </div>

      <div className="about-card">
        {rows.map(([k, v]) => (
          <div className="about-row" key={k}>
            <span className="about-key">{k}</span>
            <span className="about-val">{v}</span>
          </div>
        ))}
      </div>
    </section>
  );
};

const PANES = { appearance: Appearance, datetime: DateTime, apps: Apps, about: About };

const Settings = ({ system }) => {
  const [active, setActive] = useState("appearance");
  const Pane = PANES[active];

  return (
    <div className="settings">
      <nav className="set-nav">
        <div className="set-nav-head">Settings</div>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            className={`set-nav-item ${active === s.id ? "active" : ""}`}
            onClick={() => setActive(s.id)}
          >
            <span className="set-nav-icon">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </nav>

      <div className="set-content">
        <Pane system={system} />
      </div>
    </div>
  );
};

export default Settings;
