import React, { useEffect, useRef, useState } from "react";
import * as storage from "../storage";
import "./vix.css";

// Vix — a modal, vim-flavoured text editor for WebOS.
// Supports NORMAL / INSERT / VISUAL / COMMAND modes with a useful subset
// of vim motions and operators. Buffers are persisted via the shared store
// (a private userData file under Electron, else localStorage) so `:w`
// survives reloads.
//
// Vix runs *inside* the terminal like vim does in a real shell: it has no
// window chrome and can only be dismissed with `:q` / `:q!` / `:wq` / `:x`,
// which call back to the host terminal via the `onQuit` prop.
const STORE_KEY = "vix:buffers";

const WELCOME = [
  "// Vix — modal editor (vim-flavoured)",
  "//",
  "// NORMAL mode (Esc): h j k l move · w b word · 0 $ ^ line · gg G file",
  "//   i a o O insert · x delete · dd yank-delete line · dw word · yy yank",
  "//   p P paste · u undo · v visual · : command",
  "// COMMAND (:): :w save · :q quit · :q! quit! · :wq / :x save+quit",
  "//   :set number · :set nonumber",
  "//",
  "// Press i to start typing.  Quit back to the terminal with :q",
  "",
  "",
];

const loadBuffer = (name) => {
  try {
    const all = JSON.parse(storage.getItem(STORE_KEY) || "{}");
    if (Array.isArray(all[name])) return all[name];
  } catch {
    /* ignore corrupt store */
  }
  return null;
};

const saveBuffer = (name, lines) => {
  let all = {};
  try {
    all = JSON.parse(storage.getItem(STORE_KEY) || "{}");
  } catch {
    all = {};
  }
  all[name] = lines;
  storage.setItem(STORE_KEY, JSON.stringify(all));
};

// Find the start column of the next word at/after `col` on a single line.
const nextWordCol = (line, col) => {
  let i = col;
  const isWord = (ch) => /\w/.test(ch);
  const onWord = i < line.length && isWord(line[i]);
  // Skip the current run (word chars or punctuation), then skip whitespace.
  if (onWord) while (i < line.length && isWord(line[i])) i++;
  else while (i < line.length && !/\s/.test(line[i]) && !isWord(line[i])) i++;
  while (i < line.length && /\s/.test(line[i])) i++;
  return i;
};

// Find the start column of the previous word before `col`.
const prevWordCol = (line, col) => {
  let i = col - 1;
  while (i > 0 && /\s/.test(line[i])) i--;
  while (i > 0 && /\w/.test(line[i - 1])) i--;
  return Math.max(0, i);
};

const Vix = ({ onQuit, filename: fileProp }) => {
  const filename = fileProp || "scratch.txt";
  const [lines, setLines] = useState(() => loadBuffer(filename) || WELCOME);
  const [cur, setCur] = useState({ r: 0, c: 0 });
  const [mode, setMode] = useState("normal"); // normal | insert | visual | command
  const [cmd, setCmd] = useState(""); // ':' command-line buffer
  const [pending, setPending] = useState(""); // partial operator e.g. "d", "g"
  const [status, setStatus] = useState(`"${filename}" — press i to edit, :q to quit`);
  const [numbers, setNumbers] = useState(true);
  const [anchor, setAnchor] = useState(null); // visual-mode start {r,c}
  const [dirty, setDirty] = useState(false);

  const register = useRef({ text: "", linewise: false });
  const history = useRef([]);
  const rootRef = useRef(null);

  // Keep focus on mount so keystrokes are captured immediately.
  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  const snapshot = () => {
    history.current.push({ lines: lines.slice(), cur: { ...cur } });
    if (history.current.length > 200) history.current.shift();
  };

  const undo = () => {
    const prev = history.current.pop();
    if (!prev) {
      setStatus("Already at oldest change");
      return;
    }
    setLines(prev.lines);
    setCur(prev.cur);
    setDirty(true);
  };

  const clampCol = (r, c, allowEnd) => {
    const len = lines[r]?.length ?? 0;
    const max = allowEnd ? len : Math.max(0, len - 1);
    return Math.min(Math.max(0, c), max);
  };

  const move = (dr, dc, allowEnd = mode === "insert") =>
    setCur((p) => {
      const r = Math.min(Math.max(0, p.r + dr), lines.length - 1);
      const c = clampCol(r, p.c + dc, allowEnd);
      return { r, c };
    });

  // --- Selection helpers (visual mode) ---------------------------------
  const selBounds = () => {
    if (!anchor) return null;
    const a = anchor;
    const b = cur;
    const before = a.r < b.r || (a.r === b.r && a.c <= b.c);
    return before ? { s: a, e: b } : { s: b, e: a };
  };

  const inSel = (r, c) => {
    const sel = selBounds();
    if (!sel) return false;
    if (r < sel.s.r || r > sel.e.r) return false;
    if (sel.s.r === sel.e.r) return c >= sel.s.c && c <= sel.e.c;
    if (r === sel.s.r) return c >= sel.s.c;
    if (r === sel.e.r) return c <= sel.e.c;
    return true;
  };

  const deleteSelection = () => {
    const sel = selBounds();
    if (!sel) return;
    snapshot();
    const { s, e } = sel;
    const next = lines.slice();
    if (s.r === e.r) {
      const ln = next[s.r];
      register.current = { text: ln.slice(s.c, e.c + 1), linewise: false };
      next[s.r] = ln.slice(0, s.c) + ln.slice(e.c + 1);
    } else {
      const first = next[s.r];
      const last = next[e.r];
      const grabbed = [
        first.slice(s.c),
        ...next.slice(s.r + 1, e.r),
        last.slice(0, e.c + 1),
      ].join("\n");
      register.current = { text: grabbed, linewise: false };
      next.splice(s.r, e.r - s.r + 1, first.slice(0, s.c) + last.slice(e.c + 1));
    }
    setLines(next);
    setCur({ r: s.r, c: clampCol(s.r, s.c, false) });
    setAnchor(null);
    setMode("normal");
    setDirty(true);
  };

  const yankSelection = () => {
    const sel = selBounds();
    if (!sel) return;
    const { s, e } = sel;
    let text;
    if (s.r === e.r) text = lines[s.r].slice(s.c, e.c + 1);
    else
      text = [
        lines[s.r].slice(s.c),
        ...lines.slice(s.r + 1, e.r),
        lines[e.r].slice(0, e.c + 1),
      ].join("\n");
    register.current = { text, linewise: false };
    setAnchor(null);
    setMode("normal");
    setStatus("yanked");
  };

  // --- Command-line (':') execution ------------------------------------
  const runCommand = (raw) => {
    const c = raw.trim();
    setMode("normal");
    setCmd("");
    if (c === "w" || c === "write") {
      saveBuffer(filename, lines);
      setDirty(false);
      setStatus(`"${filename}" ${lines.length}L written`);
    } else if (c === "q" || c === "quit") {
      // Vim refuses to quit a modified buffer unless forced with `!`.
      if (dirty) setStatus("E37: No write since last change (add ! to override)");
      else onQuit?.();
    } else if (c === "q!" || c === "quit!") {
      onQuit?.();
    } else if (c === "wq" || c === "x" || c === "wq!" || c === "x!") {
      saveBuffer(filename, lines);
      setDirty(false);
      onQuit?.();
    } else if (c === "set number" || c === "set nu") {
      setNumbers(true);
      setStatus("");
    } else if (c === "set nonumber" || c === "set nonu") {
      setNumbers(false);
      setStatus("");
    } else if (/^\d+$/.test(c)) {
      const r = Math.min(Math.max(1, +c), lines.length) - 1;
      setCur({ r, c: 0 });
    } else {
      setStatus(`E492: Not an editor command: ${c}`);
    }
  };

  // --- Key handling -----------------------------------------------------
  const onKeyDown = (e) => {
    const { key } = e;

    // COMMAND mode -----------------------------------------------------
    if (mode === "command") {
      if (key === "Enter") {
        e.preventDefault();
        runCommand(cmd);
      } else if (key === "Escape") {
        e.preventDefault();
        setMode("normal");
        setCmd("");
      } else if (key === "Backspace") {
        e.preventDefault();
        if (cmd.length === 0) setMode("normal");
        else setCmd((s) => s.slice(0, -1));
      } else if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCmd((s) => s + key);
      }
      return;
    }

    // INSERT mode ------------------------------------------------------
    if (mode === "insert") {
      if (key === "Escape") {
        e.preventDefault();
        setMode("normal");
        setCur((p) => ({ r: p.r, c: clampCol(p.r, p.c - 1, false) }));
        return;
      }
      if (key === "Enter") {
        e.preventDefault();
        snapshot();
        const ln = lines[cur.r];
        const next = lines.slice();
        next.splice(cur.r, 1, ln.slice(0, cur.c), ln.slice(cur.c));
        setLines(next);
        setCur({ r: cur.r + 1, c: 0 });
        setDirty(true);
        return;
      }
      if (key === "Backspace") {
        e.preventDefault();
        snapshot();
        const next = lines.slice();
        if (cur.c > 0) {
          const ln = next[cur.r];
          next[cur.r] = ln.slice(0, cur.c - 1) + ln.slice(cur.c);
          setLines(next);
          setCur({ r: cur.r, c: cur.c - 1 });
        } else if (cur.r > 0) {
          const prevLen = next[cur.r - 1].length;
          next.splice(cur.r - 1, 2, next[cur.r - 1] + next[cur.r]);
          setLines(next);
          setCur({ r: cur.r - 1, c: prevLen });
        }
        setDirty(true);
        return;
      }
      if (key === "Tab") {
        e.preventDefault();
        snapshot();
        const ln = lines[cur.r];
        const next = lines.slice();
        next[cur.r] = ln.slice(0, cur.c) + "  " + ln.slice(cur.c);
        setLines(next);
        setCur({ r: cur.r, c: cur.c + 2 });
        setDirty(true);
        return;
      }
      if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        snapshot();
        const ln = lines[cur.r];
        const next = lines.slice();
        next[cur.r] = ln.slice(0, cur.c) + key + ln.slice(cur.c);
        setLines(next);
        setCur({ r: cur.r, c: cur.c + 1 });
        setDirty(true);
        return;
      }
      if (key.startsWith("Arrow")) {
        e.preventDefault();
        if (key === "ArrowLeft") move(0, -1, true);
        if (key === "ArrowRight") move(0, 1, true);
        if (key === "ArrowUp") move(-1, 0, true);
        if (key === "ArrowDown") move(1, 0, true);
      }
      return;
    }

    // NORMAL / VISUAL mode --------------------------------------------
    const isVisual = mode === "visual";

    // Two-key sequences: g_, d_, y_
    if (pending) {
      e.preventDefault();
      const op = pending;
      setPending("");
      if (op === "g" && key === "g") {
        setCur({ r: 0, c: 0 });
        return;
      }
      if (op === "d" && key === "d") {
        snapshot();
        register.current = { text: lines[cur.r], linewise: true };
        const next = lines.slice();
        next.splice(cur.r, 1);
        if (next.length === 0) next.push("");
        setLines(next);
        setCur({ r: Math.min(cur.r, next.length - 1), c: 0 });
        setDirty(true);
        return;
      }
      if (op === "d" && key === "w") {
        snapshot();
        const ln = lines[cur.r];
        const end = nextWordCol(ln, cur.c);
        register.current = { text: ln.slice(cur.c, end), linewise: false };
        const next = lines.slice();
        next[cur.r] = ln.slice(0, cur.c) + ln.slice(end);
        setLines(next);
        setCur({ r: cur.r, c: clampCol(cur.r, cur.c, false) });
        setDirty(true);
        return;
      }
      if (op === "y" && key === "y") {
        register.current = { text: lines[cur.r], linewise: true };
        setStatus("1 line yanked");
        return;
      }
      return; // unknown sequence — swallow
    }

    switch (key) {
      case "h":
      case "ArrowLeft":
        e.preventDefault();
        move(0, -1);
        break;
      case "l":
      case "ArrowRight":
        e.preventDefault();
        move(0, 1);
        break;
      case "j":
      case "ArrowDown":
        e.preventDefault();
        move(1, 0);
        break;
      case "k":
      case "ArrowUp":
        e.preventDefault();
        move(-1, 0);
        break;
      case "0":
        e.preventDefault();
        setCur((p) => ({ ...p, c: 0 }));
        break;
      case "$":
        e.preventDefault();
        setCur((p) => ({ ...p, c: clampCol(p.r, lines[p.r].length, isVisual) }));
        break;
      case "^":
        e.preventDefault();
        setCur((p) => {
          const idx = lines[p.r].search(/\S/);
          return { ...p, c: idx < 0 ? 0 : idx };
        });
        break;
      case "w":
        e.preventDefault();
        setCur((p) => ({ ...p, c: clampCol(p.r, nextWordCol(lines[p.r], p.c), isVisual) }));
        break;
      case "b":
        e.preventDefault();
        setCur((p) => ({ ...p, c: prevWordCol(lines[p.r], p.c) }));
        break;
      case "G":
        e.preventDefault();
        setCur({ r: lines.length - 1, c: 0 });
        break;
      case "g":
        e.preventDefault();
        setPending("g");
        break;
      case "Escape":
        e.preventDefault();
        setPending("");
        if (isVisual) {
          setAnchor(null);
          setMode("normal");
        }
        break;
      case ":":
        e.preventDefault();
        setMode("command");
        setCmd("");
        setStatus("");
        break;
      case "v":
        e.preventDefault();
        if (isVisual) {
          setAnchor(null);
          setMode("normal");
        } else {
          setAnchor({ ...cur });
          setMode("visual");
        }
        break;
      case "u":
        e.preventDefault();
        undo();
        break;
      case "x":
        e.preventDefault();
        if (isVisual) {
          deleteSelection();
        } else {
          snapshot();
          const ln = lines[cur.r];
          if (ln.length > 0) {
            const next = lines.slice();
            next[cur.r] = ln.slice(0, cur.c) + ln.slice(cur.c + 1);
            register.current = { text: ln[cur.c] || "", linewise: false };
            setLines(next);
            setCur({ r: cur.r, c: clampCol(cur.r, cur.c, false) });
            setDirty(true);
          }
        }
        break;
      case "d":
        e.preventDefault();
        if (isVisual) deleteSelection();
        else setPending("d");
        break;
      case "y":
        e.preventDefault();
        if (isVisual) yankSelection();
        else setPending("y");
        break;
      case "p":
      case "P": {
        e.preventDefault();
        const reg = register.current;
        if (!reg.text && reg.text !== "") break;
        snapshot();
        const next = lines.slice();
        if (reg.linewise) {
          const at = key === "p" ? cur.r + 1 : cur.r;
          next.splice(at, 0, ...reg.text.split("\n"));
          setLines(next);
          setCur({ r: at, c: 0 });
        } else {
          const ln = next[cur.r];
          const at = key === "p" ? Math.min(cur.c + 1, ln.length) : cur.c;
          next[cur.r] = ln.slice(0, at) + reg.text + ln.slice(at);
          setLines(next);
          setCur({ r: cur.r, c: at + reg.text.length - 1 });
        }
        setDirty(true);
        break;
      }
      case "i":
        e.preventDefault();
        setMode("insert");
        break;
      case "I":
        e.preventDefault();
        setCur((p) => {
          const idx = lines[p.r].search(/\S/);
          return { ...p, c: idx < 0 ? 0 : idx };
        });
        setMode("insert");
        break;
      case "a":
        e.preventDefault();
        setCur((p) => ({ ...p, c: clampCol(p.r, p.c + 1, true) }));
        setMode("insert");
        break;
      case "A":
        e.preventDefault();
        setCur((p) => ({ ...p, c: lines[p.r].length }));
        setMode("insert");
        break;
      case "o": {
        e.preventDefault();
        snapshot();
        const next = lines.slice();
        next.splice(cur.r + 1, 0, "");
        setLines(next);
        setCur({ r: cur.r + 1, c: 0 });
        setMode("insert");
        setDirty(true);
        break;
      }
      case "O": {
        e.preventDefault();
        snapshot();
        const next = lines.slice();
        next.splice(cur.r, 0, "");
        setLines(next);
        setCur({ r: cur.r, c: 0 });
        setMode("insert");
        setDirty(true);
        break;
      }
      default:
        break;
    }
  };

  const modeLabel = {
    normal: "NORMAL",
    insert: "INSERT",
    visual: "VISUAL",
    command: "COMMAND",
  }[mode];

  const gutterWidth = String(lines.length).length;

  return (
    <div
      className="vix"
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={() => rootRef.current?.focus()}
    >
      <div className="vix-buffer">
        {lines.map((ln, r) => (
          <div className="vix-line" key={r}>
            {numbers && (
              <span className="vix-gutter" style={{ width: `${gutterWidth + 1}ch` }}>
                {r + 1}
              </span>
            )}
            <span className="vix-text">
              {renderLine(ln, r, cur, mode, inSel)}
            </span>
          </div>
        ))}
      </div>

      <div className={`vix-status vix-${mode}`}>
        <span className="vix-mode">{`-- ${modeLabel} --`}</span>
        <span className="vix-file">
          {filename}
          {dirty ? " [+]" : ""}
        </span>
        <span className="vix-cmd">
          {mode === "command" ? `:${cmd}` : status}
        </span>
        <span className="vix-pos">
          {cur.r + 1},{cur.c + 1}
        </span>
      </div>
    </div>
  );
};

// Render a single line, drawing the block cursor (normal/visual) and any
// visual-selection highlight as nested spans.
function renderLine(ln, r, cur, mode, inSel) {
  const showCursor = mode !== "insert" && mode !== "command" && r === cur.r;
  const padded = ln.length === 0 ? " " : ln;
  return [...padded].map((ch, c) => {
    const isCursor = showCursor && c === cur.c && (ln.length > 0 || c === 0);
    const selected = mode === "visual" && inSel(r, c) && c < ln.length;
    let cls = "";
    if (isCursor) cls = "vix-cursor";
    else if (selected) cls = "vix-sel";
    return (
      <span key={c} className={cls}>
        {ch}
      </span>
    );
  });
}

export default Vix;
