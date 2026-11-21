#!/usr/bin/env node
/**
 * scripts/start.mjs
 * Inicia el servidor de producción de apps/web,
 * compatible con cualquier gestor de paquetes (pnpm, npm, bun).
 *
 * Equivale a: pnpm --filter @pegm/web start
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const webDir = resolve(root, "apps", "web");

const candidates = [
  resolve(root, "node_modules", ".bin", "next"),
  resolve(webDir, "node_modules", ".bin", "next"),
  resolve(root, "node_modules", "next", "dist", "bin", "next"),
];
const nextBin = candidates.find(existsSync);
if (!nextBin) {
  console.error("[start.mjs] No se encontró el binario de next");
  process.exit(1);
}

const result = spawnSync(process.execPath, [nextBin, "start", "-H", "0.0.0.0", "-p", "3000"], {
  cwd: webDir,
  stdio: "inherit",
  // Asegurar modo producción aunque el entorno padre exporte NODE_ENV=development.
  env: { ...process.env, NODE_ENV: "production" },
});

process.exit(result.status ?? 0);
