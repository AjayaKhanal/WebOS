import React, { useEffect, useRef, useState } from "react";
import * as storage from "../storage";
import "./notes.css";

// Quick scratchpad. The note body auto-saves (debounced) to the shared
// persistent store, so it survives reloads and reinstalls just like Vix
// buffers do.
const STORE_KEY = "notes:content";

const Notes = () => {
  const [text, setText] = useState(() => storage.getItem(STORE_KEY) || "");
  const [saved, setSaved] = useState(true);
  const mounted = useRef(false);

  useEffect(() => {
    // Skip the save on first render — nothing has changed yet.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setSaved(false);
    const t = setTimeout(() => {
      storage.setItem(STORE_KEY, text);
      setSaved(true);
    }, 400);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <div className="notes-app">
      <textarea
        className="notes-area"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Jot something down…"
        spellCheck={false}
        autoFocus
      />
      <div className="notes-status">
        <span>{text.length} chars</span>
        <span className={saved ? "notes-saved" : "notes-saving"}>
          {saved ? "Saved" : "Saving…"}
        </span>
      </div>
    </div>
  );
};

export default Notes;
