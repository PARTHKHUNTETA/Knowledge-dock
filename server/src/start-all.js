/**
 * Run the HTTP API and BullMQ workers in one process tree.
 * Required on Railway (and similar hosts) so file uploads on the API disk
 * are visible to the indexing worker — separate services do not share /uploads.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const children = [];

function run(script) {
  const child = spawn(process.execPath, [path.join(dir, script)], {
    stdio: "inherit",
    env: process.env,
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    for (const other of children) {
      if (other !== child && !other.killed) other.kill("SIGTERM");
    }
    if (signal) process.kill(process.pid, signal);
    else process.exit(code ?? 1);
  });
}

function shutdown(signal) {
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

run("index.js");
run("worker.js");
