const ls = {
  name: "ls",
  usage: "ls [dir]           list a directory",
  run({ args, cwd, fs }) {
    const target = args[0] ? fs.resolve(cwd, args[0]) : cwd;
    const node = fs.getNode(fs.getRoot(), target);
    if (!node) return [`ls: cannot access '${args[0]}': No such file or directory`];
    if (node.type === "file") return [node.name];
    const items = (node.children || []).map((c) =>
      c.type === "folder" || c.children ? `${c.name}/` : c.name
    );
    return [items.join("    ")];
  },
};

export default ls;
