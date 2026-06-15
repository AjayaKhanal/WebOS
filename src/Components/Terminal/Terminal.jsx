import React, { useEffect, useRef, useState } from "react";
import {
  ensureLoaded,
  getRoot,
  getNode,
  resolve,
  toPath,
  mkdir,
  createFile,
  move,
  remove,
} from "../fileSystem";
import { COMMANDS, findCommand } from "./commands";
import Vix from "../Vix/Vix";
import "./terminal.css";

// Filesystem helpers bundled for command context (ctx.fs).
const fs = { getRoot, getNode, resolve, toPath, mkdir, createFile, move, remove };

const Terminal = ({ system }) => {
  const [lines, setLines] = useState([
    "WebOS Terminal [Version 1.0]",
    'Type "help" for a list of commands.',
    "",
  ]);
  const [input, setInput] = useState("");
  const [cwd, setCwd] = useState([]); // path segments from root
  const [editor, setEditor] = useState(null); // { file } while Vix is open
  const bodyRef = useRef(null);

  useEffect(() => {
    ensureLoaded();
  }, []);

  const prompt = `user@webos:${toPath(cwd)}$`;

  const run = (raw) => {
    const cmd = raw.trim();
    const [name, ...args] = cmd.split(/\s+/);
    setInput("");

    // Echo the typed command line back into the buffer.
    const echo = () => setLines((prev) => [...prev, `${prompt} ${cmd}`]);

    if (name === "") {
      echo();
      return;
    }

    const command = findCommand(name);
    if (!command) {
      setLines((prev) => [...prev, `${prompt} ${cmd}`, `command not found: ${name}`]);
      return;
    }

    // Imperative actions a command may invoke instead of returning output.
    const term = {
      setCwd,
      clear: () => setLines([]),
      openEditor: (file) => {
        echo();
        setEditor({ file });
      },
    };

    const out = command.run({ args, invoked: name, system, cwd, fs, term, commands: COMMANDS });

    // A command returns null when it has already managed the screen itself
    // (e.g. clear wiped the buffer, vix mounted the editor).
    if (out == null) return;
    setLines((prev) => [...prev, `${prompt} ${cmd}`, ...out]);
  };

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [lines]);

  // While Vix is open it owns the whole terminal surface, just like vim in a
  // real shell. There is no window chrome and no close button — the only way
  // out is a Vix command (:q / :q! / :wq / :x), which fires onQuit.
  if (editor) {
    return (
      <div className="terminal">
        <Vix filename={editor.file} onQuit={() => setEditor(null)} />
      </div>
    );
  }

  return (
    <div
      className="terminal"
      onClick={(e) => e.currentTarget.querySelector("input")?.focus()}
    >
      <div className="terminal-body" ref={bodyRef}>
        {lines.map((l, i) => (
          <div key={i} className="terminal-line">{l}</div>
        ))}
        <div className="terminal-input-row">
          <span className="terminal-prompt">{prompt}</span>
          <input
            className="terminal-input"
            value={input}
            autoFocus
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run(input)}
          />
        </div>
      </div>
    </div>
  );
};

export default Terminal;
