// Launches an installed app by id or label, e.g. `open calculator`. Matching is
// case-insensitive. If the app exists in the catalog but isn't installed, point
// the user at `apt install`; otherwise report it as unknown.
const open = {
  name: "open",
  aliases: ["launch"],
  usage: "open <app>         open an app by id or name",
  run({ args, system }) {
    const installed = (system?.apps || []).filter((a) => !a.hidden);

    if (!args.length) {
      const names = installed.map((a) => a.id);
      return [
        "open: missing app — usage: open <id>",
        names.length ? `Available: ${names.join(", ")}` : "",
      ].filter(Boolean);
    }
    if (!system?.openApp) return ["open: launcher unavailable"];

    const query = args.join(" ").toLowerCase();
    const app =
      installed.find((a) => a.id.toLowerCase() === query) ||
      installed.find((a) => a.label.toLowerCase() === query);

    if (!app) {
      const inCatalog = (system.catalog || []).find(
        (a) => a.id.toLowerCase() === query || a.label.toLowerCase() === query
      );
      if (inCatalog)
        return [`open: ${args.join(" ")} is not installed — try: apt install ${inCatalog.id}`];
      return [`open: app "${args.join(" ")}" not found — run "apps" to see what's available`];
    }

    system.openApp(app.id);
    return [`Opening ${app.icon} ${app.label}…`];
  },
};

export default open;
