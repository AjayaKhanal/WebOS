const cd = {
  name: "cd",
  usage: "cd [dir]           change directory",
  run({ args, cwd, fs, term }) {
    const target = args[0] ? fs.resolve(cwd, args[0]) : [];
    const node = fs.getNode(fs.getRoot(), target);
    if (!node) return [`cd: ${args[0]}: No such file or directory`];
    if (node.type === "file") return [`cd: ${args[0]}: Not a directory`];
    term.setCwd(target);
    return [];
  },
};

export default cd;
