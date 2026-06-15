import React, { useEffect, useRef, useState } from "react";
import { readContent, writeContent } from "../fileSystem";
import "./textpad.css";

// TextPad — a simple, non-modal Notepad-style editor. This is the default
// editor used when a file is opened from the File Explorer. Edits are saved
// to the shared file system (keyed by absolute path) so they survive reloads
// and are visible to the Terminal and File Explorer.

const TextPad = ({ payload }) => {
  const [name, setName] = useState("untitled.txt");
  const [key, setKey] = useState("untitled.txt"); // storage key (abs path or name)
  const [text, setText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const areaRef = useRef(null);

  // Load the requested file (a saved copy wins over the original on disk).
  useEffect(() => {
    const file = payload?.name || "untitled.txt";
    const storeKey = payload?.path || file;
    setName(file);
    setKey(storeKey);
    setDirty(false);

    const saved = readContent(storeKey);
    if (saved != null) {
      setText(saved);
      setStatus("opened saved copy");
      return;
    }
    if (payload?.url) {
      setStatus("loading…");
      let active = true;
      fetch(payload.url)
        .then((r) => r.text())
        .then((t) => active && (setText(t), setStatus("")))
        .catch(() => active && setStatus("could not open file"));
      return () => {
        active = false;
      };
    }
    setText("");
    setStatus("");
  }, [payload?.name, payload?.path, payload?.url]);

  const save = () => {
    writeContent(key, text);
    setDirty(false);
    setStatus(`saved "${name}"`);
  };

  const newFile = () => {
    setName("untitled.txt");
    setKey("untitled.txt");
    setText("");
    setDirty(false);
    setStatus("new file");
    areaRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
  };

  const charCount = text.length;
  const lineCount = text.length ? text.split("\n").length : 0;

  return (
    <div className="textpad">
      <div className="textpad-toolbar">
        <button className="textpad-btn" onClick={newFile} title="New file">
          🗎 New
        </button>
        <button className="textpad-btn" onClick={save} title="Save (Ctrl+S)">
          💾 Save
        </button>
        <span className="textpad-name">
          {name}
          {dirty ? " •" : ""}
        </span>
      </div>

      <textarea
        ref={areaRef}
        className="textpad-area"
        value={text}
        spellCheck={false}
        placeholder="Start typing…"
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
          if (status) setStatus("");
        }}
      />

      <div className="textpad-status">
        <span>{status}</span>
        <span>
          {lineCount} lines · {charCount} chars
        </span>
      </div>
    </div>
  );
};

export default TextPad;
