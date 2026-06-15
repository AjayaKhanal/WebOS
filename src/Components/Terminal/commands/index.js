// Terminal command registry. Each command lives in its own file and exports
// { name, aliases?, usage, run(ctx) }. Adding a command is as simple as
// creating a file here and listing it in COMMANDS below — `help` and the
// dispatcher pick it up automatically.
import help from "./help";
import whoami from "./whoami";
import date from "./date";
import write from "./write";
import pwd from "./pwd";
import ls from "./ls";
import cd from "./cd";
import mkdir from "./mkdir";
import touch from "./touch";
import mv from "./mv";
import rm from "./rm";
import apps from "./apps";
import open from "./open";
import apt from "./apt";
import edit from "./edit";
import vix from "./vix";
import clear from "./clear";

// Order here is the order shown by `help`.
export const COMMANDS = [
  help,
  whoami,
  date,
  write,
  pwd,
  ls,
  cd,
  mkdir,
  touch,
  mv,
  rm,
  apps,
  open,
  apt,
  edit,
  vix,
  clear,
];

// Lookup table mapping every name and alias to its command.
const registry = {};
for (const command of COMMANDS) {
  registry[command.name] = command;
  for (const alias of command.aliases || []) registry[alias] = command;
}

export const findCommand = (name) => registry[name];
