#!/usr/bin/env node
/**
 * scripts/start.mjs
 * Inicia el servidor de producción de apps/web,
 * compatible con cualquier gestor de paquetes (pnpm, npm, bun).
 *
 * Equivale a: pnpm --filter @pegm/web start
 *
 * El binario de Next se resuelve con `scripts/next-bin.mjs`: nunca se ejecuta
 * el shim de shell `node_modules/.bin/next` con Node (ver ese módulo).
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { nextInvoker } from "./next-bin.mjs";

const root = path.resolve(import.meta.dirname, "..");
const webDir = path.join(root, "apps", "web");

const next = nextInvoker(webDir, root);
if (!next) {
  console.error("[start.mjs] No se encontró el binario de next. ¿Se instalaron las dependencias?");
  process.exit(1);
}

const result = spawnSync(next.command, [...next.args, "start", "-H", "0.0.0.0", "-p", "3000"], {
  cwd: webDir,
  stdio: "inherit",
  env: { ...process.env },
});

process.exit(result.status ?? 0);
