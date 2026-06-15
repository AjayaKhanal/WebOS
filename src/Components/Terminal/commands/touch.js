const touch = {
  name: "touch",
  usage: "touch <name...>    create file(s)",
  run({ args, cwd, fs }) {
    if (!args.length) return ["touch: missing operand"];
    const out = [];
    for (const a of args) {
      try {
        fs.createFile(fs.resolve(cwd, a));
      } catch (e) {
        out.push(`touch: ${e.message}`);
      }
    }
    return out;
  },
};

export default touch;
