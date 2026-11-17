/**
 * @file next-bin.mjs
 * @description Resuelve el punto de entrada JavaScript de Next.js y devuelve
 * cómo lanzarlo con el intérprete actual (`process.execPath`).
 *
 * Por qué existe: los gestores de paquetes (pnpm, npm, bun) materializan
 * `node_modules/.bin/next` como un **shim de shell** (`#!/bin/sh …`), no como
 * JavaScript. Ejecutar ese shim con `node` falla con
 * `SyntaxError: missing ) after argument list`, que es exactamente lo que
 * rompía `pnpm dev`, `pnpm build` y `pnpm start` fuera de un entorno con
 * `next` en el PATH. La forma portable —y la que ya usaba
 * `scripts/start-e2e.mjs`— es apuntar al módulo real `next/dist/bin/next`.
 *
 * Uso:
 *   import { nextInvoker } from "./next-bin.mjs";
 *   const next = nextInvoker(appDir);           // null si no está instalado
 *   spawnSync(next.command, [...next.args, "build"], { cwd: appDir });
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Raíz del repositorio (padre de `scripts/`). */
export const repoRoot = path.resolve(__dirname, "..");

/**
 * Resuelve la ruta absoluta al binario JS de Next (`next/dist/bin/next`).
 *
 * Orden de resolución:
 *  1. `require.resolve` desde la aplicación y luego desde la raíz: respeta los
 *     enlaces simbólicos de pnpm/bun y el hoisting de npm, y devuelve la copia
 *     que realmente ve cada app del workspace.
 *  2. Rutas explícitas `node_modules/next/dist/bin/next` (app y raíz) como red
 *     de seguridad si el resolve falla por un `package.json` ausente.
 *
 * @param {string} appDir Directorio de la app (`apps/web`, `apps/admin`).
 * @param {string} [root] Raíz del monorepo (por defecto, `repoRoot`).
 * @returns {string | null} Ruta al binario JS, o `null` si Next no está instalado.
 */
export function resolveNextEntry(appDir, root = repoRoot) {
  for (const base of [appDir, root]) {
    if (!base) continue;
    try {
      const requerir = createRequire(path.join(base, "package.json"));
      const entrada = requerir.resolve("next/dist/bin/next");
      if (existsSync(entrada)) return entrada;
    } catch {
      // Next no es visible desde este directorio: se prueba el siguiente.
    }
  }
  const candidatos = [appDir, root]
    .filter(Boolean)
    .map((base) => path.join(base, "node_modules", "next", "dist", "bin", "next"));
  return candidatos.find((candidato) => existsSync(candidato)) ?? null;
}

/**
 * Devuelve el comando y los argumentos base para lanzar Next con Node.
 *
 * @param {string} appDir Directorio de la app que se va a compilar o servir.
 * @param {string} [root] Raíz del monorepo (por defecto, `repoRoot`).
 * @returns {{ command: string, args: string[] } | null} `null` si Next no está
 * instalado (quien llama decide si es un error fatal).
 */
export function nextInvoker(appDir, root = repoRoot) {
  const entrada = resolveNextEntry(appDir, root);
  if (!entrada) return null;
  return { command: process.execPath, args: [entrada] };
}
