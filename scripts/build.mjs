import { spawn } from "node:child_process";

const experimentalRequireModule = "--experimental-require-module";
const nodeOptions = process.env.NODE_OPTIONS ?? "";
const supportsFlag = process.allowedNodeEnvironmentFlags.has(experimentalRequireModule);
const compatibleNodeOptions = !supportsFlag || nodeOptions.includes(experimentalRequireModule)
  ? nodeOptions
  : `${nodeOptions} ${experimentalRequireModule}`.trim();

const child = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "build"], {
  env: compatibleNodeOptions ? { ...process.env, NODE_OPTIONS: compatibleNodeOptions } : process.env,
  stdio: "inherit",
});

child.once("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
