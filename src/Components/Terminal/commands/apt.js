// Linux-style package manager for desktop apps. The "packages" are the apps in
// the catalog; installing one makes it appear on the desktop and Start menu.
const apt = {
  name: "apt",
  aliases: ["apt-get"],
  usage: "apt <op> [pkg]     manage apps: list | search | install | remove",
  run({ args, system }) {
    const catalog = (system?.catalog || []).filter((a) => !a.hidden);
    const installed = (id) => system?.isInstalled?.(id);
    const [sub, pkg] = args;

    if (!sub || sub === "list") {
      return [
        "Listing… Done",
        ...catalog.map(
          (a) =>
            `${a.id}/${installed(a.id) ? "installed" : "store"}  ${a.icon} ${a.label}` +
            (a.core ? " [core]" : "")
        ),
      ];
    }
    if (sub === "search") {
      const q = (pkg || "").toLowerCase();
      const hits = catalog.filter(
        (a) => a.id.includes(q) || a.label.toLowerCase().includes(q)
      );
      return hits.length
        ? hits.map((a) => `${a.id} - ${a.label}${installed(a.id) ? " [installed]" : ""}`)
        : [`apt: no apps match "${pkg || ""}"`];
    }
    if (sub === "install") {
      const app = catalog.find((a) => a.id === pkg);
      if (!pkg) return ["apt install: missing package — usage: apt install <id>"];
      if (!app) return [`E: Unable to locate package ${pkg}`];
      if (installed(pkg)) return [`${pkg} is already the newest version (installed).`];
      if (system?.installApp?.(pkg))
        return [
          "Reading package lists… Done",
          "Building dependency tree… Done",
          "The following NEW package will be installed:",
          `  ${pkg}`,
          `Setting up ${pkg} (${app.label}) …`,
          `${app.icon} ${app.label} installed — find it on the desktop and Start menu.`,
        ];
      return [`apt: failed to install ${pkg}`];
    }
    if (sub === "remove" || sub === "purge") {
      const app = catalog.find((a) => a.id === pkg);
      if (!pkg) return [`apt ${sub}: missing package — usage: apt ${sub} <id>`];
      if (!app || !installed(pkg)) return [`apt: app "${pkg}" is not installed`];
      if (app.core) return [`apt: ${pkg} is a core app and cannot be removed`];
      if (system?.removeApp?.(pkg))
        return [`Removing ${pkg} (${app.label}) …`, `${app.icon} ${app.label} removed.`];
      return [`apt: failed to remove ${pkg}`];
    }
    return [
      `apt: invalid operation: ${sub}`,
      "Usage: apt list | apt search <q> | apt install <id> | apt remove <id>",
    ];
  },
};

export default apt;
