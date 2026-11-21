#!/usr/bin/env node
/**
 * scripts/build.mjs
 * Compila apps/web (y apps/admin si existe) con Next.js,
 * compatible con cualquier gestor de paquetes (pnpm, npm, bun).
 *
 * Equivale a: pnpm --filter @pegm/web build && pnpm --filter @pegm/admin build
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function runNext(appDir, ...args) {
  // Buscar next en root/node_modules o en el propio app/node_modules
  const candidates = [
    resolve(root, "node_modules", ".bin", "next"),
    resolve(appDir, "node_modules", ".bin", "next"),
    resolve(root, "node_modules", "next", "dist", "bin", "next"),
    resolve(appDir, "node_modules", "next", "dist", "bin", "next"),
  ];
  const nextBin = candidates.find(existsSync);
  if (!nextBin) {
    console.error(`[build.mjs] No se encontró el binario de next en ${appDir}`);
    process.exit(1);
  }
  console.log(`[build.mjs] Building ${appDir}...`);
  const result = spawnSync(process.execPath, [nextBin, ...args], {
    cwd: appDir,
    stdio: "inherit",
    // Next.js requiere NODE_ENV=production en build; evita fallos de prerender cuando el shell exporta NODE_ENV=development.
    env: { ...process.env, NODE_ENV: "production" },
  });
  if (result.status !== 0) {
    console.error(`[build.mjs] Build falló con código ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

// Build web
runNext(resolve(root, "apps", "web"), "build");

// Build admin (si existe)
const adminDir = resolve(root, "apps", "admin");
if (existsSync(resolve(adminDir, "package.json"))) {
  runNext(adminDir, "build");
}

console.log("[build.mjs] ✅ Build completado.");
