import React, { useEffect, useRef, useState } from "react";
import "./firstLoad.css";

// Each boot step has a label and a rough weight (how long it "takes").
// Progress and the terminal log are both driven from this single source,
// so the bar and the text stay in sync.
const BOOT_STEPS = [
  { label: "Loading system configuration", weight: 1 },
  { label: "Mounting file systems", weight: 1.2 },
  { label: "Starting system services", weight: 1.4 },
  { label: "Initializing network interfaces", weight: 1.1 },
  { label: "Verifying security certificates", weight: 1.3 },
  { label: "Loading user profile", weight: 1 },
  { label: "Restoring session data", weight: 1.2 },
  { label: "Starting desktop environment", weight: 1 },
];

const FINISH_DELAY = 900; // hold on "System ready" before handing off

const FirstLoad = ({ onFinish }) => {
  // Completed log lines: { label, ok: true }
  const [log, setLog] = useState([]);
  // Index of the step currently running (null once everything is done).
  const [activeIndex, setActiveIndex] = useState(0);
  // Smoothly-animated progress shown on the bar + percentage (0–100).
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  const targetRef = useRef(0);
  const finishedRef = useRef(false);

  // ── Step driver: walk through the boot steps on (slightly random) timers,
  //    pushing each completed step into the log and nudging the progress target.
  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const totalWeight = BOOT_STEPS.reduce((sum, s) => sum + s.weight, 0);
    const timers = [];
    let accumulated = 0;

    const runStep = (i) => {
      if (i >= BOOT_STEPS.length) {
        targetRef.current = 100;
        setActiveIndex(null);
        return;
      }

      setActiveIndex(i);

      // How long this step "runs" before completing.
      const base = reduceMotion ? 90 : 420;
      const jitter = reduceMotion ? 0 : Math.random() * 500;
      const duration = base + jitter;

      timers.push(
        setTimeout(() => {
          accumulated += BOOT_STEPS[i].weight;
          // Cap mid-sequence at 99% so the bar only hits 100% at the very end.
          targetRef.current = Math.min(
            99,
            Math.round((accumulated / totalWeight) * 100)
          );
          setLog((prev) => [...prev, { label: BOOT_STEPS[i].label, ok: true }]);
          runStep(i + 1);
        }, duration)
      );
    };

    runStep(0);
    return () => timers.forEach(clearTimeout);
  }, []);

  // ── Progress animator: ease the displayed number toward the live target so
  //    the bar fills smoothly instead of jumping between milestones.
  useEffect(() => {
    const id = setInterval(() => {
      setProgress((prev) => {
        const target = targetRef.current;
        if (prev >= target) return prev;
        // Move a fraction of the remaining distance for a natural ease-out.
        const next = prev + Math.max(1, (target - prev) * 0.18);
        return next >= target ? target : next;
      });
    }, 30);

    return () => clearInterval(id);
  }, []);

  // ── Finish: once the bar reaches 100%, show "System ready" then hand off.
  useEffect(() => {
    if (progress >= 100 && !finishedRef.current) {
      finishedRef.current = true;
      setReady(true);
      const timer = setTimeout(() => onFinish?.(), FINISH_DELAY);
      return () => clearTimeout(timer);
    }
  }, [progress, onFinish]);

  const pct = Math.round(progress);

  return (
    <div className="boot-screen">
      <div className="overlay" />

      <div className="cyber-box" role="status" aria-live="polite">
        <div className="boot-header">
          <span className="boot-brand">OS</span>
          <span className="boot-version">v1.0</span>
        </div>

        {/* Accumulating terminal log */}
        <div className="terminal">
          {log.map((entry, i) => (
            <div className="line done" key={i}>
              <span className="line-text">{entry.label}</span>
              <span className="status-ok">[ OK ]</span>
            </div>
          ))}

          {activeIndex !== null && (
            <div className="line active">
              <span className="line-text">{BOOT_STEPS[activeIndex].label}</span>
              <span className="spinner" aria-hidden="true" />
            </div>
          )}

          {ready && (
            <div className="line system-ready">
              <span className="line-text">System ready</span>
              <span className="cursor">█</span>
            </div>
          )}
        </div>

        {/* Progress bar + percentage */}
        <div className="progress-row">
          <div className="progress-container">
            <div className="progress-bar" style={{ width: `${pct}%` }} />
          </div>
          <div className="percentage">{pct}%</div>
        </div>
      </div>
    </div>
  );
};

export default FirstLoad;
