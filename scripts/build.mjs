#!/usr/bin/env node
/**
 * scripts/build.mjs
 * Compila apps/web (y apps/admin si existe) con Next.js,
 * compatible con cualquier gestor de paquetes (pnpm, npm, bun).
 *
 * Equivale a: pnpm --filter @pegm/web build && pnpm --filter @pegm/admin build
 *
 * El binario de Next se resuelve con `scripts/next-bin.mjs`: nunca se ejecuta
 * el shim de shell `node_modules/.bin/next` con Node (ver ese módulo).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { nextInvoker } from "./next-bin.mjs";

const root = path.resolve(import.meta.dirname, "..");

function runNext(appDir, ...args) {
  const next = nextInvoker(appDir, root);
  if (!next) {
    console.error(`[build.mjs] No se encontró el binario de next en ${appDir}`);
    process.exit(1);
  }
  console.log(`[build.mjs] Building ${appDir}...`);
  const result = spawnSync(next.command, [...next.args, ...args], {
    cwd: appDir,
    stdio: "inherit",
    env: { ...process.env },
  });
  if (result.status !== 0) {
    console.error(`[build.mjs] Build falló con código ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

// Build web
runNext(path.join(root, "apps", "web"), "build");

// Build admin (si existe)
const adminDir = path.join(root, "apps", "admin");
if (existsSync(path.join(adminDir, "package.json"))) {
  runNext(adminDir, "build");
}

console.log("[build.mjs] ✅ Build completado.");
