import React from "react";
import "./window.css";

// Minimum window dimensions enforced while resizing.
const MIN_W = 280;
const MIN_H = 160;

// Reusable window frame: title bar, controls, drag + resize logic.
// The actual app UI is rendered via `app.Component`.
const Window = ({
  win,
  app,
  zIndex,
  system,
  payload,
  onClose,
  onMin,
  onMax,
  onFocus,
  onMove,
  onResize,
}) => {
  const startDrag = (e) => {
    if (win.maximized) return;
    onFocus();
    const offsetX = e.clientX - win.position.x;
    const offsetY = e.clientY - win.position.y;
    const move = (ev) =>
      onMove({ x: ev.clientX - offsetX, y: ev.clientY - offsetY });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Resize from any edge or corner. `dir` is a compass string containing any
  // of n/s/e/w. West/north edges move the window's origin as they shrink so
  // the opposite edge stays pinned, matching real window-manager behaviour.
  const startResize = (dir) => (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (win.maximized) return;
    onFocus();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = win.size.w;
    const startH = win.size.h;
    const startLeft = win.position.x;
    const startTop = win.position.y;
    const right = startLeft + startW;
    const bottom = startTop + startH;

    const move = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let w = startW;
      let h = startH;
      let left = startLeft;
      let top = startTop;
      if (dir.includes("e")) w = Math.max(MIN_W, startW + dx);
      if (dir.includes("s")) h = Math.max(MIN_H, startH + dy);
      if (dir.includes("w")) {
        w = Math.max(MIN_W, startW - dx);
        left = right - w;
      }
      if (dir.includes("n")) {
        h = Math.max(MIN_H, startH - dy);
        top = bottom - h;
      }
      onMove({ x: left, y: top });
      onResize({ w, h });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const style = win.maximized
    ? { left: 0, top: 0, width: "100%", height: "calc(100% - 48px)", zIndex }
    : {
        left: win.position.x,
        top: win.position.y,
        width: win.size.w,
        height: win.size.h,
        zIndex,
      };

  const AppComponent = app.Component;

  return (
    <div className="window" style={style} onMouseDown={onFocus}>
      <div
        className="window-titlebar"
        onPointerDown={startDrag}
        onDoubleClick={onMax}
      >
        <span className="window-title">{app.icon} {app.label}</span>
        <div className="window-controls">
          <button className="wc wc-min" onClick={onMin} title="Minimize">─</button>
          <button className="wc wc-max" onClick={onMax} title="Maximize">▢</button>
          <button className="wc wc-close" onClick={onClose} title="Close">✕</button>
        </div>
      </div>
      <div className="window-body">
        <AppComponent system={system} payload={payload} />
      </div>
      {!win.maximized && (
        <>
          <div className="rz rz-n" onPointerDown={startResize("n")} />
          <div className="rz rz-s" onPointerDown={startResize("s")} />
          <div className="rz rz-e" onPointerDown={startResize("e")} />
          <div className="rz rz-w" onPointerDown={startResize("w")} />
          <div className="rz rz-ne" onPointerDown={startResize("ne")} />
          <div className="rz rz-nw" onPointerDown={startResize("nw")} />
          <div className="rz rz-se" onPointerDown={startResize("se")} />
          <div className="rz rz-sw" onPointerDown={startResize("sw")} />
        </>
      )}
    </div>
  );
};

export default Window;
