const { spawn } = require("node:child_process");

const child = spawn(
  process.execPath,
  ["-e", "setInterval(() => {}, 1000)"],
  { stdio: "ignore" }
);

console.log("PARENT_PID=" + process.pid);
console.log("CHILD_PID=" + child.pid);

setInterval(() => {}, 1000);
