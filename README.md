# WebOS

A Linux‑style desktop environment that runs in the browser — and ships as a native desktop app via Electron. Boot it up and you get a draggable window manager, a taskbar and start menu, an installable app catalog, a working terminal, and a shared virtual file system that persists across reloads.

Built with [React 19](https://react.dev/) (Create React App) and packaged for Windows, macOS, and Linux with [electron‑builder](https://www.electron.build/).

## Features

- **Window manager** — open multiple windows (even several of the same app), drag, resize, minimize, maximize, and focus them. New windows cascade so they never march off‑screen.
- **Desktop shell** — desktop icons, a Start menu, a right‑click context menu, a live clock, and a wallpaper picker.
- **Installable app catalog** — a Linux‑style "store": some apps ship installed, others wait until you install them via `apt install <id>` in the Terminal or from **Settings → Apps**. Core apps can't be uninstalled.
- **Shared virtual file system** — a single mutable tree shared by the File Explorer and the Terminal. Files and folders created or renamed in one surface immediately show up in the other.
- **Persistence** — installed apps, preferences, wallpaper, and the file system all survive reloads. In the packaged app data is stored in a private file in the OS user‑data directory; in a plain browser it falls back to `localStorage`.
- **Boot sequence** — a binary "welcome" animation and a boot loader play on first open, then drop you onto the desktop (skipped on same‑session reloads).

## Built‑in apps

| App | Notes |
| --- | --- |
| 📁 **Files** | File Explorer over the shared virtual file system. *(core)* |
| 💻 **Terminal** | A shell with its own command set — see below. *(core)* |
| ⚙️ **Settings** | Preferences plus the app store (install / uninstall). *(core)* |
| 🌐 **Browser** | Embeds real websites (via Electron `<webview>`). |
| 🗒️ **TextPad** | Simple text editor; opens files from the File Explorer. |
| 🔢 **Calculator** | Basic calculator. |
| 🕒 **Clock** | Extra app — installable from the store. |
| 📝 **Notes** | Extra app — installable from the store. |

## Terminal

The Terminal ships a small Unix‑like command set. Each command lives in its own file under [src/Components/Terminal/commands/](src/Components/Terminal/commands/) and is auto‑registered, so `help` always lists what's available:

```
help    whoami    date    write    pwd    ls    cd    mkdir
touch   mv        rm      apps     open   apt   edit  vix   clear
```

- `apt install <id>` / `apt remove <id>` — manage installed apps from the shell.
- `open <app>` — launch a desktop app from the terminal.
- `vix <file>` — a vim‑like editor hosted *inside* the terminal (not a desktop window).
- `ls`, `cd`, `mkdir`, `touch`, `mv`, `rm`, `pwd` — operate on the same file system the File Explorer uses.

## Getting started

Requires [Node.js](https://nodejs.org/). Install dependencies first:

```bash
npm install
```

### Run in the browser

```bash
npm start
```

Opens [http://localhost:3000](http://localhost:3000). Persistence uses `localStorage`; the in‑app Browser's `<webview>` features are only available under Electron.

### Run as a desktop app (development)

```bash
npm run desktop
```

Starts the CRA dev server and launches Electron pointed at it (with hot reload).

### Build a distributable

```bash
npm run desktop:build
```

Produces a production React build and packages a native installer into `dist/` — NSIS on Windows, DMG on macOS, AppImage on Linux.

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Run the React app in the browser (dev server). |
| `npm run build` | Production React build into `build/`. |
| `npm test` | Run the test runner in watch mode. |
| `npm run electron` | Launch Electron against an existing build. |
| `npm run desktop` | Dev server + Electron with hot reload. |
| `npm run desktop:build` | Build React and package the desktop app into `dist/`. |

## Project structure

```
electron/                 Electron main process, preload bridge, persistent store
  main.js                 Creates the frameless native window; window + storage IPC
  preload.js              Safe bridge exposed to the renderer (window controls, store)
  store.js                Private JSON file in the OS user-data directory
public/
  files/                  Seed file system (manifest.json + /etc, /home, /var, …)
src/
  App.js                  Boot sequence: BinaryWelcome → FirstLoad → Desktop
  Pages/Desktop/          The desktop shell (icons, windows, taskbar, menus)
  Components/
    apps.js               App catalog + install flags (core / defaultInstalled / hidden)
    fileSystem.js         Shared, persistent virtual file system
    storage.js            Persistence shim (Electron file ↔ localStorage)
    Window/               Draggable / resizable window chrome
    Taskbar/              Taskbar + system tray
    Terminal/             Terminal app and its auto-registered command registry
    FileExplorer/ Browser/ TextPad/ Calculator/ Settings/ Clock/ Notes/ Vix/
```

## How it fits together

- [src/App.js](src/App.js) drives the one‑time boot animation, then renders the desktop.
- [src/Pages/Desktop/Desktop.jsx](src/Pages/Desktop/Desktop.jsx) is the shell: it tracks open windows and installed apps, persists preferences, and hands every app a shared `system` context (so one app can launch another, e.g. File Explorer opening a file in TextPad).
- [src/Components/apps.js](src/Components/apps.js) is the single source of truth for which apps exist and how they install.
- [src/Components/fileSystem.js](src/Components/fileSystem.js) is the shared file tree, seeded once from `public/files/manifest.json` and then living in persistent storage.
- [src/Components/storage.js](src/Components/storage.js) abstracts persistence so the same code works in the browser (`localStorage`) and in Electron (private user‑data file).

## License

Private project (`"private": true` in `package.json`).
