// Move/rename. Registered under both `mv` and `rename`; `invoked` is the name
// the user actually typed so error messages echo it correctly.
const mv = {
  name: "mv",
  aliases: ["rename"],
  usage: "mv <src> <dst>     move/rename (alias: rename)",
  run({ args, invoked, cwd, fs }) {
    const ops = args.filter((a) => !a.startsWith("-"));
    if (ops.length < 2) return [`${invoked}: missing operand`];
    try {
      fs.move(fs.resolve(cwd, ops[0]), fs.resolve(cwd, ops[1]));
    } catch (e) {
      return [`${invoked}: ${e.message}`];
    }
    return [];
  },
};

export default mv;
