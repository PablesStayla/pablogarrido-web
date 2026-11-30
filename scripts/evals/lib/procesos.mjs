/**
 * @file procesos.mjs
 * @description Lanzamiento de procesos hijo con tope de tiempo y validación de comandos permitidos.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import { spawn, spawnSync } from "node:child_process";
import { MAX_CAPTURA } from "./comun.mjs";

function matarArbol(child) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
      windowsHide: true,
      stdio: "ignore",
    });
    return;
  }
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {
      // El proceso ya terminó.
    }
  }
}

const resultadoSinProceso = (mensaje) => ({
  exitCode: null,
  timedOut: false,
  error: mensaje,
  stdout: "",
  stderr: "",
  duracionMs: 0,
});

/** Conserva solo los últimos MAX_CAPTURA caracteres de un flujo. */
export function acotarCaptura(previo, trozo) {
  const texto = previo + trozo;
  return texto.length > MAX_CAPTURA ? texto.slice(texto.length - MAX_CAPTURA) : texto;
}

// spawn puede lanzar de forma síncrona (p. ej. EINVAL): se devuelve como dato.
function lanzar(comando, args, { cwd, env, shell, entrada }) {
  try {
    const child = spawn(comando, args, {
      cwd,
      env,
      shell,
      stdio: [entrada === null ? "ignore" : "pipe", "pipe", "pipe"],
      windowsHide: true,
      detached: process.platform !== "win32",
    });
    return { child };
  } catch (error) {
    return { error: error.message };
  }
}

function capturarSalida(child) {
  const salida = { stdout: "", stderr: "" };
  for (const flujo of ["stdout", "stderr"]) {
    child[flujo]?.on("data", (trozo) => {
      salida[flujo] = acotarCaptura(salida[flujo], String(trozo));
    });
  }
  return salida;
}

function enviarEntrada(child, entrada) {
  if (entrada === null || !child.stdin) return;
  child.stdin.on("error", () => {});
  child.stdin.write(entrada);
  child.stdin.end();
}

const programarTope = (timeoutMs, alAgotar) => (timeoutMs ? setTimeout(alAgotar, timeoutMs) : null);

export function runChild({
  comando,
  args = [],
  shell = false,
  cwd,
  env,
  timeoutMs = null,
  entrada = null,
}) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    const lanzado = lanzar(comando, args, { cwd, env, shell, entrada });
    if (lanzado.error) {
      resolve(resultadoSinProceso(lanzado.error));
      return;
    }
    const { child } = lanzado;
    const salida = capturarSalida(child);
    let timedOut = false;
    const tope = programarTope(timeoutMs, () => {
      timedOut = true;
      matarArbol(child);
    });
    enviarEntrada(child, entrada);
    const finalizar = (extra) => {
      clearTimeout(tope);
      resolve({
        exitCode: null,
        timedOut,
        error: null,
        stdout: salida.stdout,
        stderr: salida.stderr,
        duracionMs: Date.now() - inicio,
        ...extra,
      });
    };
    child.on("error", (error) => finalizar({ error: error.message }));
    child.on("close", (code, signal) => finalizar({ exitCode: code, signal }));
  });
}

export const ejecutarExe = (comando, args, opciones) =>
  runChild({ comando, args, shell: false, ...opciones });

export const git = (clon, args, entorno) =>
  ejecutarExe("git", args, { cwd: clon, env: entorno, timeoutMs: 5 * 60 * 1000 });

const EJECUTABLES_PERMITIDOS = new Set(["pnpm", "node"]);

const TOKEN_PERMITIDO = /^[A-Za-z0-9@._:/=-]+$/;

/**
 * Valida un token de línea de comandos: sin metacaracteres de shell, sin rutas
 * absolutas y sin traversal. Fail-closed: un token fuera de dominio aborta la
 * corrida en lugar de ejecutarse.
 */
function exigirTexto(token, contexto) {
  if (typeof token !== "string" || token.length === 0) {
    throw new Error(`${contexto}: token vacío o no textual`);
  }
}

function esRutaProhibida(token) {
  return token.startsWith("/") || /^[A-Za-z]:/.test(token) || token.split("/").includes("..");
}

export function validarToken(token, contexto = "token") {
  exigirTexto(token, contexto);
  if (!TOKEN_PERMITIDO.test(token)) {
    throw new Error(`${contexto}: token no permitido "${token}" (solo letras, dígitos y @._:/-=)`);
  }
  if (esRutaProhibida(token)) {
    throw new Error(`${contexto}: ruta absoluta o traversal no permitida "${token}"`);
  }
  return token;
}

/** "pnpm test:e2e" → { exe, args } con allowlist de ejecutable y tokens válidos. */
export function parseComando(comando) {
  const tokens = String(comando).trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) throw new Error("comando vacío");
  const [exe, ...args] = tokens;
  if (!EJECUTABLES_PERMITIDOS.has(exe)) {
    throw new Error(`ejecutable no permitido "${exe}" en "${comando}" (permitidos: pnpm, node)`);
  }
  for (const token of tokens) validarToken(token, `comando "${comando}"`);
  return { exe, args };
}

/**
 * Lanzamiento sin shell. En Windows los .cmd (pnpm, claude) no son ejecutables
 * directos (spawn sin shell → EINVAL), así que se envuelven en ComSpec con
 * /d /s /c, que preserva stdin/stdout (verificado con pnpm y node).
 */
export function construirLanzamiento(
  exe,
  args = [],
  plataforma = process.platform,
  comspec = process.env.ComSpec,
) {
  return plataforma === "win32" ? envolverEnComspec(exe, args, comspec) : { comando: exe, args };
}

function envolverEnComspec(exe, args, comspec) {
  return { comando: comspec || "cmd.exe", args: ["/d", "/s", "/c", exe, ...args] };
}
