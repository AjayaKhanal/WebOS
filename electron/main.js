// Electron main process: creates the native desktop window that hosts
// the WebOS UI. In development it loads the CRA dev server; in a packaged
// build it loads the static files produced by `npm run build`.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const store = require("./store");

const isDev = !app.isPackaged && process.env.ELECTRON_START_URL;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: "#1a1a26",
    show: false,
    // A frameless window makes the in-app taskbar/title bars feel native
    // instead of sitting inside an OS window chrome.
    frame: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      // Enables the in-app Browser to embed real websites via <webview>.
      webviewTag: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "build", "index.html"));
  }

  // Show only once the renderer has painted to avoid a white flash.
  mainWindow.once("ready-to-show", () => mainWindow.show());

  // Open external links (real http/https URLs) in the user's browser
  // rather than navigating the app window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http")) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });
}

// Window control IPC so the in-app chrome can drive the native window.
ipcMain.on("window:minimize", () => mainWindow?.minimize());
ipcMain.on("window:maximize", () => {
  if (!mainWindow) return;
  mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
});
ipcMain.on("window:close", () => mainWindow?.close());

// Persistent storage IPC. Reads are synchronous (sendSync) so the renderer
// can initialise React state in the same blocking way it did with
// localStorage; writes are fire-and-forget.
ipcMain.on("store:get", (e, key) => {
  e.returnValue = store.get(key);
});
ipcMain.on("store:set", (_e, key, value) => store.set(key, value));
ipcMain.on("store:remove", (_e, key) => store.remove(key));

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
