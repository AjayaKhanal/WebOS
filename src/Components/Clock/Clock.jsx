import React, { useEffect, useState } from "react";
import { formatTime, formatDate } from "../desktopData";
import "./clock.css";

// A simple desk clock: large digital time + live seconds + date. Honours the
// user's 12/24h and time-zone preferences chosen in Settings.
const Clock = ({ system }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const prefs = system?.prefs;
  const seconds = String(now.getSeconds()).padStart(2, "0");

  return (
    <div className="clock-app">
      <div className="clock-face">
        <span className="clock-time">{formatTime(now, prefs)}</span>
        <span className="clock-seconds">{seconds}</span>
      </div>
      <div className="clock-date">{formatDate(now, prefs)}</div>
    </div>
  );
};

export default Clock;
