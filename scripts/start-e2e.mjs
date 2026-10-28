import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const dataDirectory = path.join(repoRoot, "data");
for (const file of ["e2e.db", "e2e.db-wal", "e2e.db-shm"]) {
  rmSync(path.join(dataDirectory, file), { force: true });
}
const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const databaseUrl = `file:${path.join(dataDirectory, "e2e.db")}`;
const children = [];
let closing = false;

function closeAll(signal = "SIGTERM") {
  if (closing) return;
  closing = true;
  for (const child of children) child.kill(signal);
}

for (const [app, port] of [["admin", "3101"], ["web", "3100"]]) {
  const child = spawn(process.execPath, [next, "dev", "-p", port], {
    cwd: path.join(repoRoot, "apps", app),
    stdio: "inherit",
    env: {
      ...process.env,
      PEGM_APP: app,
      TURSO_DATABASE_URL: databaseUrl,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? "admin@pablo.cl",
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "admin1234",
    },
  });
  children.push(child);
  child.on("exit", (code) => {
    if (closing) return;
    console.error(`[e2e] ${app} terminó con código ${code}`);
    closeAll();
    process.exitCode = code || 1;
  });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => closeAll(signal));
}
