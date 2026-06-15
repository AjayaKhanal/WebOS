// Echoes the text inside double quotes, e.g. write "hello".
const write = {
  name: "write",
  usage: 'write "text"       print text inside quotes',
  run({ args }) {
    const rest = args.join(" ");
    const match = rest.match(/^"([^"]*)"$/);
    return match
      ? [match[1]]
      : ['write: text must be wrapped in quotes, e.g. write "hello"'];
  },
};

export default write;
