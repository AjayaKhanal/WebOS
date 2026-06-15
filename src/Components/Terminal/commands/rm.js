const rm = {
  name: "rm",
  usage: "rm [-r] <name...>  delete file(s)/folder(s)",
  run({ args, cwd, fs }) {
    const ops = args.filter((a) => !a.startsWith("-"));
    if (!ops.length) return ["rm: missing operand"];
    const out = [];
    for (const a of ops) {
      try {
        fs.remove(fs.resolve(cwd, a));
      } catch (e) {
        out.push(`rm: ${e.message}`);
      }
    }
    return out;
  },
};

export default rm;
