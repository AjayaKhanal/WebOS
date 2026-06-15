const pwd = {
  name: "pwd",
  usage: "pwd                print working directory",
  run({ cwd, fs }) {
    return [fs.toPath(cwd)];
  },
};

export default pwd;
