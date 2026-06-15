import React, { useEffect, useRef, useState } from "react";
import { formatTime, formatDate } from "../desktopData";
import * as storage from "../storage";

const VOL_KEY = "tray:volume";
const WIFI_KEY = "tray:wifi";

// System tray — network, volume and battery indicators plus the clock.
// Each indicator opens a popup panel and reflects/controls real state:
//   • network  → navigator.onLine + a simulated Wi-Fi toggle
//   • volume   → persisted level + mute, with a live slider
//   • battery  → the Battery Status API where available
const Tray = ({ time, prefs }) => {
  const [open, setOpen] = useState(null); // 'net' | 'volume' | 'battery' | null
  const rootRef = useRef(null);

  // ---- volume (persisted) ------------------------------------------------
  const [volume, setVolume] = useState(() => {
    const v = parseInt(storage.getItem(VOL_KEY), 10);
    return Number.isFinite(v) ? v : 65;
  });
  const [muted, setMuted] = useState(false);
  useEffect(() => storage.setItem(VOL_KEY, String(volume)), [volume]);

  // ---- network -----------------------------------------------------------
  const [online, setOnline] = useState(navigator.onLine);
  const [wifiOn, setWifiOn] = useState(() => storage.getItem(WIFI_KEY) !== "off");
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  const connected = wifiOn && online;

  // ---- battery (Battery Status API) -------------------------------------
  const [battery, setBattery] = useState({ supported: true, level: null, charging: false });
  useEffect(() => {
    let active = true;
    const sync = (b) =>
      setBattery({ supported: true, level: Math.round(b.level * 100), charging: b.charging });
    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        if (!active) return;
        sync(b);
        b.addEventListener("levelchange", () => sync(b));
        b.addEventListener("chargingchange", () => sync(b));
      });
    } else {
      setBattery({ supported: false, level: null, charging: false });
    }
    return () => {
      active = false;
    };
  }, []);

  // Dismiss the open popup on any outside click.
  useEffect(() => {
    if (!open) return;
    const dismiss = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(null);
    };
    window.addEventListener("click", dismiss);
    return () => window.removeEventListener("click", dismiss);
  }, [open]);

  const toggle = (id) => setOpen((cur) => (cur === id ? null : id));

  // ---- glyphs ------------------------------------------------------------
  const netGlyph = connected ? "📶" : "📵";
  const volGlyph = muted || volume === 0 ? "🔇" : volume < 34 ? "🔈" : volume < 67 ? "🔉" : "🔊";

  return (
    <div className="tray-cluster" ref={rootRef}>
      <button
        className={`tray-icon ${open === "net" ? "active" : ""}`}
        title={connected ? "Network: connected" : "Network: disconnected"}
        onClick={(e) => {
          e.stopPropagation();
          toggle("net");
        }}
      >
        {netGlyph}
      </button>

      <button
        className={`tray-icon ${open === "volume" ? "active" : ""}`}
        title={`Volume ${muted ? "muted" : `${volume}%`}`}
        onClick={(e) => {
          e.stopPropagation();
          toggle("volume");
        }}
      >
        {volGlyph}
      </button>

      <button
        className={`tray-icon ${open === "battery" ? "active" : ""}`}
        title={
          !battery.supported
            ? "Battery: unavailable"
            : `Battery ${battery.level ?? "?"}%${battery.charging ? " (charging)" : ""}`
        }
        onClick={(e) => {
          e.stopPropagation();
          toggle("battery");
        }}
      >
        <BatteryIcon battery={battery} />
      </button>

      <div className="clock">
        <span>{formatTime(time, prefs)}</span>
        <span>{formatDate(time, prefs)}</span>
      </div>

      {/* ---- popups ---- */}
      {open === "net" && (
        <div className="tray-popup" onClick={(e) => e.stopPropagation()}>
          <div className="tray-popup-title">Network</div>
          <div className="tray-row">
            <span>Wi-Fi</span>
            <button
              className={`switch ${wifiOn ? "on" : ""}`}
              onClick={() => {
                const next = !wifiOn;
                setWifiOn(next);
                storage.setItem(WIFI_KEY, next ? "on" : "off");
              }}
            >
              <span className="switch-knob" />
            </button>
          </div>
          <div className="tray-net-status">
            {connected ? (
              <>
                <span className="dot dot-on" /> Connected · WebOS-Net
              </>
            ) : wifiOn ? (
              <>
                <span className="dot dot-off" /> No internet connection
              </>
            ) : (
              <>
                <span className="dot dot-off" /> Wi-Fi is off
              </>
            )}
          </div>
        </div>
      )}

      {open === "volume" && (
        <div className="tray-popup" onClick={(e) => e.stopPropagation()}>
          <div className="tray-popup-title">Volume</div>
          <div className="tray-row">
            <button className="vol-mute" onClick={() => setMuted((m) => !m)} title="Mute">
              {volGlyph}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={muted ? 0 : volume}
              onChange={(e) => {
                setVolume(Number(e.target.value));
                setMuted(false);
              }}
              className="vol-slider"
            />
            <span className="vol-val">{muted ? 0 : volume}</span>
          </div>
        </div>
      )}

      {open === "battery" && (
        <div className="tray-popup" onClick={(e) => e.stopPropagation()}>
          <div className="tray-popup-title">Battery</div>
          {battery.supported && battery.level !== null ? (
            <>
              <div className="bat-big">
                {battery.level}% {battery.charging && <span className="bat-charge">⚡ charging</span>}
              </div>
              <div className="bat-bar">
                <span
                  className={`bat-fill ${battery.level <= 15 ? "low" : ""}`}
                  style={{ width: `${battery.level}%` }}
                />
              </div>
            </>
          ) : (
            <div className="tray-net-status">Battery status unavailable on this device.</div>
          )}
        </div>
      )}
    </div>
  );
};

// A single battery glyph whose fill width tracks the charge percentage —
// red when low, with a charging bolt. Falls back to 🔋 when the Battery
// Status API isn't available.
const BatteryIcon = ({ battery }) => {
  if (!battery.supported || battery.level === null) {
    return <span className="bat-emoji">🔋</span>;
  }
  const low = battery.level <= 15 && !battery.charging;
  return (
    <span className="bat-icon" aria-hidden="true">
      <span className="bat-shell">
        <span
          className={`bat-level ${low ? "low" : ""} ${battery.charging ? "charging" : ""}`}
          style={{ width: `${Math.max(8, battery.level)}%` }}
        />
        {battery.charging && <span className="bat-bolt">⚡</span>}
      </span>
      <span className="bat-cap" />
    </span>
  );
};

export default Tray;
