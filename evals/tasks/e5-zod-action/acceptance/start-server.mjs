// Arranca el servidor de aceptación con PostgreSQL efímero (pegm_e2e).
// Espejo de scripts/start-e2e.mjs, pero autocontenido dentro del clon:
// este archivo vive en <clon>/acceptance/start-server.mjs.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e";
const parsed = new URL(url);
if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/pegm_e2e") {
  throw new Error(
    "La aceptación solo puede recrear la BD local pegm_e2e. TEST_DATABASE_URL inválida.",
  );
}

// Esquema base prístino (solo 0000: 0001+ asume roles Supabase, ausentes aquí).
const setupPool = new Pool({ connectionString: url, max: 1 });
try {
  await setupPool.query("DROP SCHEMA IF EXISTS public CASCADE");
  await setupPool.query("CREATE SCHEMA public");
  const sql = readFileSync(path.join(root, "drizzle/0000_supabase_postgres.sql"), "utf8");
  for (const statement of sql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean)) {
    await setupPool.query(statement);
  }
} finally {
  await setupPool.end();
}

// La aceptación necesita la app ADMIN (login + /admin/mensajes). El panel
// siembra el usuario admin al conectar cuando PEGM_APP=admin.
const adminDir = path.join(root, "apps", "admin");
const next = require.resolve("next/dist/bin/next");
const port = String(process.argv[2] ?? "3200");

const servidor = spawn(process.execPath, [next, "dev", "-p", port], {
  cwd: adminDir,
  stdio: "inherit",
  env: {
    ...process.env,
    PEGM_APP: "admin",
    DATABASE_URL: url,
    TEST_DATABASE_URL: url,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? "admin@pablo.cl",
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "admin1234",
    AUTH_SECRET: process.env.AUTH_SECRET ?? "acceptance-not-for-production",
    RATE_LIMIT_SECRET: process.env.RATE_LIMIT_SECRET ?? "acceptance-rate-limit-key",
  },
});

servidor.on("exit", (codigo) => process.exit(codigo ?? 1));
for (const senal of ["SIGINT", "SIGTERM"]) {
  process.on(senal, () => servidor.kill(senal));
}
