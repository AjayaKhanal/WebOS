const apps = {
  name: "apps",
  usage: "apps               list installed apps",
  run({ system }) {
    return (system?.apps || [])
      .filter((a) => !a.hidden)
      .map((a) => `${a.icon}  ${a.label}`);
  },
};

export default apps;
