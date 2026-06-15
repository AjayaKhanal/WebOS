// Catalog of every application available to the desktop — both the ones
// installed out of the box and the extras that live in the "store" until the
// user installs them (linux-style, via `apt install <id>` in the Terminal or
// the Settings → Apps pane).
//
// Each entry pairs metadata (id/label/icon) with the component that renders
// the application's UI + logic, plus install flags:
//   defaultInstalled  installed on a fresh system (shows on the desktop)
//   core              essential app that cannot be uninstalled
//   hidden            never shown as an icon / in the store (e.g. helpers)
import FileExplorer from "./FileExplorer/FileExplorer";
import Browser from "./Browser/Browser";
import Terminal from "./Terminal/Terminal";
import Calculator from "./Calculator/Calculator";
import Settings from "./Settings/Settings";
import TextPad from "./TextPad/TextPad";
import Clock from "./Clock/Clock";
import Notes from "./Notes/Notes";

// Vix is intentionally NOT registered here: it is a terminal program (like
// vim), launched and hosted inside the Terminal via the `vix` command, not a
// desktop window with its own title bar / maximize / close controls.
export const APPS = [
  { id: "files", label: "Files", icon: "📁", Component: FileExplorer, defaultInstalled: true, core: true },
  { id: "terminal", label: "Terminal", icon: "💻", Component: Terminal, defaultInstalled: true, core: true },
  { id: "settings", label: "Settings", icon: "⚙️", Component: Settings, defaultInstalled: true, core: true },
  { id: "browser", label: "Browser", icon: "🌐", Component: Browser, defaultInstalled: true },
  { id: "textpad", label: "TextPad", icon: "🗒️", Component: TextPad, defaultInstalled: true },
  { id: "calculator", label: "Calculator", icon: "🔢", Component: Calculator, defaultInstalled: true },
  // Extras — ship uninstalled so there is something to install.
  { id: "clock", label: "Clock", icon: "🕒", Component: Clock },
  { id: "notes", label: "Notes", icon: "📝", Component: Notes },
];

// Look up an app's metadata + component by id.
export const findApp = (id) => APPS.find((a) => a.id === id);

// The ids that make up a fresh install. Used to seed the persisted
// installed-apps list the first time the desktop boots.
export const DEFAULT_INSTALLED_IDS = APPS.filter((a) => a.defaultInstalled).map((a) => a.id);
