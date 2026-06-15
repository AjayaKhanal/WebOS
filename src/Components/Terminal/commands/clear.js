// Wipes the screen. Returns null because term.clear() already replaced the
// buffer, so the dispatcher must not append the usual echo line.
const clear = {
  name: "clear",
  usage: "clear              clear the screen",
  run({ term }) {
    term.clear();
    return null;
  },
};

export default clear;
