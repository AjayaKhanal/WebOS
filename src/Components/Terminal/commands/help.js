// Lists every registered command using its `usage` string. Because it reads
// the live command list from ctx, new commands appear here automatically.
const help = {
  name: "help",
  usage: "help               show this message",
  run({ commands }) {
    return ["Available commands:", ...commands.map((c) => `  ${c.usage}`)];
  },
};

export default help;
