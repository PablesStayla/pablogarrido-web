/**
 * @file comun.mjs
 * @description Constantes, registro, rutas seguras y entorno saneado del motor de evals.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";

export const TEMP_ROOT = path.join(os.tmpdir(), "pegm-evals");

const CREDENCIALES_PRUEBA = { ADMIN_EMAIL: "admin@pablo.cl", ADMIN_PASSWORD: "admin1234" };

const VARIABLES_SENSIBLES = [
  "TURSO_DATABASE_URL",
  "TURSO_AUTH_TOKEN",
  "AUTH_SECRET",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
  "NEXT_PUBLIC_SITE_URL",
];

export const TIMEOUT_INSTALL_MS = 15 * 60 * 1000;

export const TIMEOUT_GATE_MS = 10 * 60 * 1000;

export const MAX_CAPTURA = 256 * 1024;

export const TAIL_DETALLE = 2000;

export const log = (mensaje) => console.log(`[evals] ${mensaje}`);

export const tail = (texto, limite = TAIL_DETALLE) => {
  const limpio = (texto ?? "").trim();
  return limpio.length > limite ? `…${limpio.slice(limpio.length - limite)}` : limpio;
};

/**
 * Verifica que `child` quede dentro de `parent` (resolución absoluta + guarda
 * de prefijo por segmento, para no confundir "eval" con "eval-otro").
 */
export function assertInside(parent, child, etiqueta) {
  const base = path.resolve(parent);
  const destino = path.resolve(child);
  if (destino !== base && !destino.startsWith(base + path.sep)) {
    throw new Error(`${etiqueta}: "${destino}" queda fuera de "${base}"`);
  }
  return destino;
}

/**
 * Entorno saneado para todos los procesos de la corrida: nunca variables de
 * Turso/administrador reales; credenciales de prueba y AUTH_SECRET efímero.
 */
// Permite usar LLM_API_KEY (contrato de .env.example) con Google Gemini por defecto en OpenCode.
function debeCopiarClaveGemini(env) {
  return Boolean(
    env.LLM_API_KEY && !env.LLM_BASE_URL && !env.GEMINI_API_KEY && !env.GOOGLE_API_KEY,
  );
}

export function sanitizeEnv(base, secreto = crypto.randomBytes(32).toString("hex")) {
  const env = { ...base };
  for (const nombre of VARIABLES_SENSIBLES) delete env[nombre];
  env.AUTH_SECRET = secreto;
  env.ADMIN_EMAIL = CREDENCIALES_PRUEBA.ADMIN_EMAIL;
  env.ADMIN_PASSWORD = CREDENCIALES_PRUEBA.ADMIN_PASSWORD;
  if (debeCopiarClaveGemini(env)) env.GEMINI_API_KEY = env.LLM_API_KEY;
  return env;
}

/** Evidencia del entorno sin secretos (spec §4.2). */
export function resumenEntorno() {
  return {
    AUTH_SECRET: "<efímero por corrida>",
    ADMIN_EMAIL: CREDENCIALES_PRUEBA.ADMIN_EMAIL,
    ADMIN_PASSWORD: "<oculta> (credencial de prueba)",
    TURSO_DATABASE_URL: "<ausente a propósito>",
    TURSO_AUTH_TOKEN: "<ausente a propósito>",
  };
}
