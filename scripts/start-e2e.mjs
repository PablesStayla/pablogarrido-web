import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { Pool } from "pg";

const root = path.resolve(import.meta.dirname, "..");
const url =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e";
const parsed = new URL(url);
if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/pegm_e2e") {
  throw new Error("Los E2E solo pueden recrear la BD local pegm_e2e. TEST_DATABASE_URL inválida.");
}

// Destructive setup is strictly scoped to local disposable pegm_e2e.
const setupPool = new Pool({ connectionString: url, max: 1 });
try {
  await setupPool.query("DROP SCHEMA IF EXISTS public CASCADE");
  await setupPool.query("CREATE SCHEMA public");
  // Las migraciones de Supabase revocan permisos de estos roles; en un PostgreSQL
  // desechable hay que crearlos para que la secuencia completa sea aplicable.
  await setupPool.query(`DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  END $$`);
  const journal = JSON.parse(readFileSync(path.join(root, "drizzle/meta/_journal.json"), "utf8"));
  for (const entry of journal.entries) {
    const sqlText = readFileSync(path.join(root, `drizzle/${entry.tag}.sql`), "utf8");
    for (const statement of sqlText
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean)) {
      await setupPool.query(statement);
    }
  }
} finally {
  await setupPool.end();
}

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const children = [];
let closing = false;
function closeAll(signal = "SIGTERM") {
  if (closing) return;
  closing = true;
  for (const child of children) child.kill(signal);
}
for (const [app, port] of [
  ["admin", "3101"],
  ["web", "3100"],
]) {
  const child = spawn(process.execPath, [next, "dev", "-p", port], {
    cwd: path.join(root, "apps", app),
    stdio: "inherit",
    env: {
      ...process.env,
      PEGM_APP: app,
      DATABASE_URL: url,
      TEST_DATABASE_URL: url,
      AUTH_SECRET: process.env.AUTH_SECRET ?? "integration-test-not-for-production",
      RATE_LIMIT_SECRET: process.env.RATE_LIMIT_SECRET ?? "integration-test-rate-limit-key",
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
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => closeAll(signal));
