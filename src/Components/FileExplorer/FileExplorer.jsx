import React, { useEffect, useState, useSyncExternalStore } from "react";
import {
  ensureLoaded,
  subscribe,
  getSnapshot,
  getNode,
  mkdir,
  createFile,
  move,
  remove,
  toPath,
} from "../fileSystem";
import "./fileExplorer.css";

// Originals are served over HTTP from public/files; `node.path` points there.
const FILES_BASE = `${process.env.PUBLIC_URL}/files`;

const isImage = (name) => /\.(png|jpe?g|gif|svg|webp|bmp)$/i.test(name);

// Known text extensions, extensionless config files (e.g. `hostname`) and
// dotfiles (e.g. `.bashrc`) are editable text.
const isText = (name) => {
  if (/\.(txt|md|json|js|jsx|css|html|csv|log|conf|cfg|sh|xml|ya?ml|ini|env)$/i.test(name))
    return true;
  const base = name.startsWith(".") ? name.slice(1) : name;
  return !base.includes(".");
};

const FileExplorer = ({ system }) => {
  const root = useSyncExternalStore(subscribe, getSnapshot);
  const [cwd, setCwd] = useState(["home", "user"]); // path segments from root; opens in the user's home
  const [preview, setPreview] = useState(null);
  const [menu, setMenu] = useState(null); // { x, y, node }

  useEffect(() => {
    ensureLoaded();
  }, []);

  // If the current directory was removed/renamed elsewhere, fall back to root.
  useEffect(() => {
    if (root && !getNode(root, cwd)) setCwd([]);
  }, [root, cwd]);

  if (!root) {
    return <div className="explorer explorer-loading">Loading files…</div>;
  }

  const current = getNode(root, cwd) || root;
  const children = current.children || [];

  const open = (node) => {
    setMenu(null);
    if (node.type === "folder" || node.children) {
      setCwd((p) => [...p, node.name]);
      setPreview(null);
      return;
    }
    openFile(node);
  };

  const openFile = (node) => {
    const full = toPath([...cwd, node.name]);
    if (isImage(node.name)) {
      if (node.path) setPreview({ node, kind: "image", content: `${FILES_BASE}/${node.path}` });
      else setPreview({ node, kind: "system" });
      return;
    }
    if (isText(node.name)) {
      // Text files open in TextPad, the system's default text editor.
      const url = node.path ? `${FILES_BASE}/${node.path}` : undefined;
      if (system?.openApp) {
        system.openApp("textpad", { name: node.name, path: full, url });
        return;
      }
    }
    // Binaries, devices and unknown types: nothing to view.
    setPreview({ node, kind: "system" });
  };

  // --- create / rename / delete --------------------------------------------
  const newFolder = () => {
    setMenu(null);
    const name = window.prompt("New folder name:");
    if (!name) return;
    try {
      mkdir([...cwd, name.trim()]);
    } catch (e) {
      window.alert(e.message);
    }
  };

  const newFile = () => {
    setMenu(null);
    const name = window.prompt("New file name:");
    if (!name) return;
    try {
      createFile([...cwd, name.trim()]);
    } catch (e) {
      window.alert(e.message);
    }
  };

  const renameNode = (node) => {
    setMenu(null);
    const next = window.prompt(`Rename "${node.name}" to:`, node.name);
    if (!next || next === node.name) return;
    try {
      move([...cwd, node.name], [...cwd, next.trim()]);
      if (preview?.node === node) setPreview(null);
    } catch (e) {
      window.alert(e.message);
    }
  };

  const deleteNode = (node) => {
    setMenu(null);
    if (!window.confirm(`Delete "${node.name}"?`)) return;
    try {
      remove([...cwd, node.name]);
      if (preview?.node === node) setPreview(null);
    } catch (e) {
      window.alert(e.message);
    }
  };

  const breadcrumbs = [{ name: "/", at: 0 }, ...cwd.map((name, i) => ({ name, at: i + 1 }))];

  return (
    <div
      className="explorer"
      onClick={() => setMenu(null)}
      onContextMenu={(e) => {
        // Right-click on empty explorer space → menu with just "New".
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY, node: null });
      }}
    >
      <div className="fx-toolbar">
        <button className="fx-btn" onClick={newFile} title="Create a new file">
          ➕ File
        </button>
        <button className="fx-btn" onClick={newFolder} title="Create a new folder">
          📁 Folder
        </button>
      </div>

      <div className="breadcrumbs">
        {breadcrumbs.map((c, i) => (
          <span key={i}>
            <button
              className="crumb"
              onClick={() => {
                setCwd((p) => p.slice(0, c.at));
                setPreview(null);
              }}
            >
              {c.name}
            </button>
            {i < breadcrumbs.length - 1 && <span className="crumb-sep">›</span>}
          </span>
        ))}
      </div>

      <div className="explorer-main">
        <div className="explorer-grid">
          {children.length === 0 && (
            <div className="fx-empty">This folder is empty.</div>
          )}
          {children.map((node) => (
            <button
              key={node.name}
              className={`explorer-item ${preview?.node === node ? "selected" : ""}`}
              onDoubleClick={() => open(node)}
              onClick={() => node.type === "file" && openFile(node)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenu({ x: e.clientX, y: e.clientY, node });
              }}
            >
              <span className="explorer-glyph">
                {node.type === "folder" || node.children
                  ? "📁"
                  : isImage(node.name)
                  ? "🖼️"
                  : "📄"}
              </span>
              <span className="explorer-name">{node.name}</span>
            </button>
          ))}
        </div>

        {preview && (
          <div className="explorer-preview">
            <div className="preview-head">
              <span>{preview.node.name}</span>
              <button className="preview-close" onClick={() => setPreview(null)}>
                ✕
              </button>
            </div>
            <div className="preview-body">
              {preview.kind === "system" && (
                <p className="preview-muted">
                  {preview.node.name} — system file (not viewable).
                </p>
              )}
              {preview.kind === "image" && (
                <img src={preview.content} alt={preview.node.name} />
              )}
            </div>
          </div>
        )}
      </div>

      {menu && (
        <div
          className="fx-menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {menu.node && (
            <>
              <button className="fx-menu-item" onClick={() => open(menu.node)}>
                Open
              </button>
              <button className="fx-menu-item" onClick={() => renameNode(menu.node)}>
                Rename…
              </button>
              <button className="fx-menu-item fx-danger" onClick={() => deleteNode(menu.node)}>
                Delete
              </button>
              <div className="fx-menu-sep" />
            </>
          )}

          {/* "New ▸" with a hover-expanded submenu of File / Folder. */}
          <div className="fx-menu-item fx-has-sub">
            <span>New</span>
            <span className="fx-sub-arrow">▸</span>
            <div className="fx-submenu">
              <button className="fx-menu-item" onClick={newFile}>
                📄 File
              </button>
              <button className="fx-menu-item" onClick={newFolder}>
                📁 Folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileExplorer;
