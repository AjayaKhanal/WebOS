// Vix runs inside the terminal like vim — it takes over the screen until the
// user quits with :q. A filename is required; bare `vix` is an error rather
// than opening an empty editor. Returns null because openEditor manages the
// screen (it echoes the command line and mounts the editor).
const vix = {
  name: "vix",
  usage: "vix [file]         open the Vix modal editor (quit with :q)",
  run({ args, term }) {
    if (!args[0]) return ["vix: missing filename — usage: vix <filename>"];
    term.openEditor(args[0]);
    return null;
  },
};

export default vix;
