import { spawn } from "node:child_process";

const experimentalRequireModule = "--experimental-require-module";
const nodeOptions = process.env.NODE_OPTIONS ?? "";
const compatibleNodeOptions = nodeOptions.includes(experimentalRequireModule)
  ? nodeOptions
  : `${nodeOptions} ${experimentalRequireModule}`.trim();

const child = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "build"], {
  env: { ...process.env, NODE_OPTIONS: compatibleNodeOptions },
  stdio: "inherit",
});

child.once("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
