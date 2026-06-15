// Shared, mutable, persistent file system used by the File Explorer and the
// Terminal. It is seeded once from public/files/manifest.json and then lives
// in the persistent store (a private userData file under Electron, else
// localStorage — see ./storage), so files/folders created or renamed from
// either surface persist and stay in sync.
//
// Node shape: { name, type: "folder" | "file", children?: Node[], path?: string }
//   - `path` (originals only) points at the real HTTP-served file under
//     public/files; user-created files have no `path` and store their content
//     in the content map keyed by absolute path.

import * as storage from "./storage";

const TREE_KEY = "fs:tree";
const CONTENT_KEY = "fs:content";
const MANIFEST_URL = `${process.env.PUBLIC_URL}/files/manifest.json`;

// ---- path helpers ----------------------------------------------------------
export const toSegs = (abs) => abs.split("/").filter(Boolean);
export const toPath = (segs) => "/" + segs.join("/");

// Resolve `arg` (absolute or relative, with . and ..) against a cwd.
export const resolve = (cwdSegs, arg) => {
  const base = arg.startsWith("/") ? [] : [...cwdSegs];
  for (const part of arg.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") base.pop();
    else base.push(part);
  }
  return base;
};

export const getNode = (root, segs) => {
  let n = root;
  for (const s of segs) {
    if (!n || !n.children) return null;
    n = n.children.find((c) => c.name === s);
  }
  return n || null;
};

const isFolder = (node) => node && (node.type === "folder" || Array.isArray(node.children));

const validateName = (name) => {
  if (!name || name.includes("/") || name === "." || name === "..")
    throw new Error(`invalid name '${name ?? ""}'`);
};

// ---- store internals -------------------------------------------------------
const clone = (x) => JSON.parse(JSON.stringify(x));
const listeners = new Set();
let loading = false;

const normalize = (node) => {
  if (isFolder(node)) {
    node.type = "folder";
    node.children = (node.children || []).map(normalize);
  } else {
    node.type = "file";
  }
  return node;
};

const loadTree = () => {
  try {
    const raw = storage.getItem(TREE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

let state = loadTree(); // root node, or null until seeded

const persist = () => storage.setItem(TREE_KEY, JSON.stringify(state));
const emit = () => listeners.forEach((l) => l());

const commit = (nextRoot) => {
  state = nextRoot;
  persist();
  emit();
};

export const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getSnapshot = () => state;
export const getRoot = () => state;

// Seed from the manifest on first use; no-op once a tree exists.
export const ensureLoaded = async () => {
  if (state || loading) return;
  loading = true;
  try {
    const res = await fetch(MANIFEST_URL);
    state = normalize(await res.json());
    persist();
  } catch {
    state = normalize({ name: "/", children: [] });
  } finally {
    loading = false;
    emit();
  }
};

// ---- content map -----------------------------------------------------------
const loadContent = () => {
  try {
    return JSON.parse(storage.getItem(CONTENT_KEY) || "{}");
  } catch {
    return {};
  }
};
const saveContent = (map) =>
  storage.setItem(CONTENT_KEY, JSON.stringify(map));

export const readContent = (absPath) => {
  const v = loadContent()[absPath];
  return typeof v === "string" ? v : null;
};
export const writeContent = (absPath, text) => {
  const map = loadContent();
  map[absPath] = text;
  saveContent(map);
};

// Move/delete content keys so file content tracks rename/remove.
const remapContent = (oldFull, newFull) => {
  const map = loadContent();
  let touched = false;
  for (const key of Object.keys(map)) {
    if (key === oldFull || key.startsWith(oldFull + "/")) {
      map[newFull + key.slice(oldFull.length)] = map[key];
      delete map[key];
      touched = true;
    }
  }
  if (touched) saveContent(map);
};
const deleteContent = (full) => {
  const map = loadContent();
  let touched = false;
  for (const key of Object.keys(map)) {
    if (key === full || key.startsWith(full + "/")) {
      delete map[key];
      touched = true;
    }
  }
  if (touched) saveContent(map);
};

// ---- operations (segs are absolute path segment arrays) --------------------
const requireParent = (root, segs, verb) => {
  const parent = getNode(root, segs.slice(0, -1));
  if (!isFolder(parent))
    throw new Error(`cannot ${verb} '${toPath(segs)}': No such file or directory`);
  const name = segs[segs.length - 1];
  validateName(name);
  if (parent.children.some((c) => c.name === name))
    throw new Error(`cannot ${verb} '${name}': File exists`);
  return { parent, name };
};

export const mkdir = (segs) => {
  if (!state) throw new Error("filesystem not ready");
  const root = clone(state);
  const { parent, name } = requireParent(root, segs, "create directory");
  parent.children.push({ name, type: "folder", children: [] });
  commit(root);
};

export const createFile = (segs) => {
  if (!state) throw new Error("filesystem not ready");
  const root = clone(state);
  const { parent, name } = requireParent(root, segs, "create file");
  parent.children.push({ name, type: "file" });
  commit(root);
};

export const remove = (segs) => {
  if (!state) throw new Error("filesystem not ready");
  if (segs.length === 0) throw new Error("cannot remove root");
  const root = clone(state);
  const parent = getNode(root, segs.slice(0, -1));
  const name = segs[segs.length - 1];
  if (!isFolder(parent) || !parent.children.some((c) => c.name === name))
    throw new Error(`cannot remove '${toPath(segs)}': No such file or directory`);
  parent.children = parent.children.filter((c) => c.name !== name);
  commit(root);
  deleteContent(toPath(segs));
};

// Rename or move. If `dstSegs` resolves to an existing folder, the source is
// moved inside it (keeping its name); otherwise `dstSegs` is the new path.
export const move = (srcSegs, dstSegs) => {
  if (!state) throw new Error("filesystem not ready");
  if (srcSegs.length === 0) throw new Error("cannot move root");
  const root = clone(state);

  const srcParent = getNode(root, srcSegs.slice(0, -1));
  const srcName = srcSegs[srcSegs.length - 1];
  const node = isFolder(srcParent)
    ? srcParent.children.find((c) => c.name === srcName)
    : null;
  if (!node)
    throw new Error(`cannot stat '${toPath(srcSegs)}': No such file or directory`);

  const dstNode = getNode(root, dstSegs);
  let parentSegs, targetName;
  if (isFolder(dstNode)) {
    parentSegs = dstSegs;
    targetName = srcName;
  } else {
    parentSegs = dstSegs.slice(0, -1);
    targetName = dstSegs[dstSegs.length - 1];
  }
  validateName(targetName);

  const dstParent = getNode(root, parentSegs);
  if (!isFolder(dstParent))
    throw new Error(`cannot move to '${toPath(parentSegs)}': Not a directory`);

  const oldFull = toPath(srcSegs);
  const newFull = toPath([...parentSegs, targetName]);
  if (newFull === oldFull) return; // no-op
  if (node.type === "folder" && newFull.startsWith(oldFull + "/"))
    throw new Error(`cannot move '${oldFull}' into itself`);
  if (dstParent.children.some((c) => c.name === targetName))
    throw new Error(`cannot move: '${targetName}' already exists`);

  srcParent.children = srcParent.children.filter((c) => c.name !== srcName);
  node.name = targetName;
  dstParent.children.push(node);
  commit(root);
  remapContent(oldFull, newFull);
};
