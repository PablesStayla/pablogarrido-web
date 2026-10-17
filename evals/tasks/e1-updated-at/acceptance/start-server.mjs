// Arranca el servidor de desarrollo de la aceptación (puerto y BD propios).
// Espejo de scripts/start-e2e.mjs, pero autocontenido dentro del clon:
// este archivo vive en <clon>/acceptance/start-server.mjs.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepararBaseDeAceptacion } from "./preparar-db.mjs";

const require = createRequire(import.meta.url);
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Base de aceptación: esquema base + filas históricas. La migración de la
// solución se aplica al primer arranque sobre datos existentes (producción).
await prepararBaseDeAceptacion();

const servidor = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", "-p", process.argv[2] ?? "3200"],
  {
    cwd: raiz,
    stdio: "inherit",
    env: {
      ...process.env,
      TURSO_DATABASE_URL: "file:./data/acceptance.db",
      ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? "admin@pablo.cl",
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "admin1234",
    },
  },
);

servidor.on("exit", (codigo) => process.exit(codigo ?? 1));
for (const senal of ["SIGINT", "SIGTERM"]) {
  process.on(senal, () => servidor.kill(senal));
}
