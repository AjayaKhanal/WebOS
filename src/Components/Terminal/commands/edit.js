const edit = {
  name: "edit",
  usage: "edit               open TextPad editor",
  run({ system }) {
    if (system?.openApp) {
      system.openApp("textpad");
      return ["Launching TextPad…"];
    }
    return ["edit: launcher unavailable"];
  },
};

export default edit;
