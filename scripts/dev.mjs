#!/usr/bin/env node
/**
 * scripts/dev.mjs
 * Lanza el servidor de desarrollo de apps/web de forma compatible con
 * cualquier gestor de paquetes (pnpm, npm, bun) y cualquier entorno
 * (local, CI, Google AI Studio).
 *
 * Equivale a: cd apps/web && next dev -H 0.0.0.0 -p 3000
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const webDir = resolve(root, "apps", "web");

// Buscar el binario de next en node_modules (raíz del monorepo o apps/web)
const candidates = [
  resolve(root, "node_modules", ".bin", "next"),
  resolve(webDir, "node_modules", ".bin", "next"),
  resolve(root, "node_modules", "next", "dist", "bin", "next"),
  resolve(webDir, "node_modules", "next", "dist", "bin", "next"),
];
const nextBin = candidates.find(existsSync);
if (!nextBin) {
  console.error("[dev.mjs] No se encontró el binario de next. ¿Se instalaron las dependencias?");
  process.exit(1);
}

const result = spawnSync(process.execPath, [nextBin, "dev", "-H", "0.0.0.0", "-p", "3000"], {
  cwd: webDir,
  stdio: "inherit",
  // Asegurar modo desarrollo explícito para next dev.
  env: { ...process.env, NODE_ENV: "development" },
});

process.exit(result.status ?? 0);
