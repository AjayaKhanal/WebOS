const mkdir = {
  name: "mkdir",
  usage: "mkdir <name...>    create folder(s)",
  run({ args, cwd, fs }) {
    if (!args.length) return ["mkdir: missing operand"];
    const out = [];
    for (const a of args) {
      try {
        fs.mkdir(fs.resolve(cwd, a));
      } catch (e) {
        out.push(`mkdir: ${e.message}`);
      }
    }
    return out;
  },
};

export default mkdir;
