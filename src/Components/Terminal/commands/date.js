const date = {
  name: "date",
  usage: "date               print current date/time",
  run() {
    return [new Date().toString()];
  },
};

export default date;
