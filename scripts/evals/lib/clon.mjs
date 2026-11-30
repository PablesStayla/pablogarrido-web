/**
 * @file clon.mjs
 * @description Tareas, clones aislados, diff, gates y aceptación.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import fs from "node:fs";
import path from "node:path";
import { TareaSchema } from "../schema.mjs";
import { assertInside, log, TAIL_DETALLE, TEMP_ROOT, TIMEOUT_INSTALL_MS, tail } from "./comun.mjs";
import { PASO_OK } from "./flags.mjs";
import {
  construirLanzamiento,
  ejecutarExe,
  git,
  parseComando,
  runChild,
  validarToken,
} from "./procesos.mjs";
import { parseNumstat } from "./salidas.mjs";

export function resolverRaiz(repoFlag) {
  const raiz = path.resolve(repoFlag ?? process.cwd());
  if (!fs.existsSync(path.join(raiz, ".git"))) {
    throw new Error(`no es un repositorio git (falta .git): ${raiz}`);
  }
  if (!fs.existsSync(path.join(raiz, "package.json"))) {
    throw new Error(`no parece el repositorio del sitio (falta package.json): ${raiz}`);
  }
  return raiz;
}

export function cargarTarea(raiz, taskId) {
  if (!taskId) throw new Error("falta --task <id>");
  const tareaDir = path.join(raiz, "evals", "tasks", taskId);
  const archivo = path.join(tareaDir, "task.json");
  if (!fs.existsSync(archivo)) throw new Error(`no existe la tarea: ${archivo}`);
  const tarea = TareaSchema.parse(JSON.parse(fs.readFileSync(archivo, "utf8")));
  if (tarea.id !== taskId) {
    throw new Error(`task.json declara id "${tarea.id}" pero se solicitó "${taskId}"`);
  }
  validarTarea(tarea);
  return { tarea, tareaDir };
}

/** Fail-closed: tokens del agente y comandos de gates/aceptación antes de ejecutar nada. */
function validarTarea(tarea) {
  validarToken(tarea.agente.tool, "task.json agente.tool");
  validarToken(tarea.agente.model, "task.json agente.model");
  for (const flag of tarea.agente.flags) validarToken(flag, "task.json agente.flags");
  for (const comando of tarea.gates) parseComando(comando);
  for (const comando of tarea.aceptacion.comandos) parseComando(comando);
}

async function prepararClon({ raiz, destino, baseCommit, entorno }) {
  assertInside(TEMP_ROOT, destino, "clon");
  if (fs.existsSync(destino) && fs.readdirSync(destino).length > 0) {
    throw new Error(`el clon ya existe (otra corrida en curso): ${destino}`);
  }
  fs.mkdirSync(destino, { recursive: true });
  log(`clonando (git clone --shared) en ${destino}`);
  PASO_OK(
    "git clone",
    await ejecutarExe("git", ["clone", "--shared", "--quiet", raiz, destino], {
      cwd: TEMP_ROOT,
      env: entorno,
      timeoutMs: 5 * 60 * 1000,
    }),
  );
  PASO_OK("git checkout", await git(destino, ["checkout", "--quiet", baseCommit], entorno));
  const verificar = await git(destino, ["rev-parse", "HEAD"], entorno);
  PASO_OK("git rev-parse", verificar);
  if (verificar.stdout.trim() !== baseCommit) {
    throw new Error(`el clon no quedó en ${baseCommit} sino en ${verificar.stdout.trim()}`);
  }
  PASO_OK("git remote remove", await git(destino, ["remote", "remove", "origin"], entorno));
  PASO_OK("git config", await git(destino, ["config", "user.name", "Evals PEGM"], entorno));
  PASO_OK("git config", await git(destino, ["config", "user.email", "evals@localhost"], entorno));
}

export async function prepararClonCompleto({ raiz, destino, baseCommit, entorno }) {
  await prepararClon({ raiz, destino, baseCommit, entorno });
  fs.writeFileSync(
    path.join(destino, ".env"),
    [
      `AUTH_SECRET="${entorno.AUTH_SECRET}"`,
      `ADMIN_EMAIL="${entorno.ADMIN_EMAIL}"`,
      `ADMIN_PASSWORD="${entorno.ADMIN_PASSWORD}"`,
      "",
    ].join("\n"),
    "utf8",
  );
  log("instalando dependencias (pnpm install --frozen-lockfile)…");
  const instalacion = parseComando("pnpm install --frozen-lockfile");
  PASO_OK(
    "pnpm install",
    await runChild({
      ...construirLanzamiento(instalacion.exe, instalacion.args),
      cwd: destino,
      env: entorno,
      timeoutMs: TIMEOUT_INSTALL_MS,
    }),
  );
}

export async function capturarDiff(clon, entorno) {
  PASO_OK("git add", await git(clon, ["add", "-A"], entorno));
  const numstat = await git(clon, ["diff", "--cached", "--numstat"], entorno);
  PASO_OK("git diff --numstat", numstat);
  const parche = await git(clon, ["diff", "--cached", "--no-color"], entorno);
  PASO_OK("git diff", parche);
  return { ...parseNumstat(numstat.stdout), parche: parche.stdout };
}

function motivoDe(corrida) {
  if (corrida.error) return "spawn";
  if (corrida.timedOut) return "timeout";
  if (corrida.signal) return "signal";
  return "exit";
}

function detalleDe(corrida, resultado, duracion, salidaMax) {
  if (corrida.timedOut) {
    return tail(
      `timeout tras ${Math.round(duracion)} s\n${corrida.stderr || corrida.stdout}`,
      salidaMax,
    );
  }
  if (resultado === "pass") return tail(corrida.stdout, 400);
  return tail(corrida.stderr || corrida.stdout, salidaMax);
}

function evaluarComando({ comando, corrida, salidaMax }) {
  const duracion = corrida.duracionMs / 1000;
  const motivo = motivoDe(corrida);
  if (corrida.error) {
    return {
      comando,
      resultado: "fail",
      exit_code: null,
      duracion_s: duracion,
      motivo,
      detalle: `no se pudo ejecutar: ${corrida.error}`,
    };
  }
  const resultado = corrida.timedOut ? "fail" : corrida.exitCode === 0 ? "pass" : "fail";
  return {
    comando,
    resultado,
    exit_code: corrida.exitCode,
    duracion_s: duracion,
    motivo,
    detalle: detalleDe(corrida, resultado, duracion, salidaMax),
  };
}

export async function correrComandos({ comandos, cwd, env, timeoutMs, salidaMax = TAIL_DETALLE }) {
  const resultados = [];
  for (const comando of comandos) {
    log(`ejecutando: ${comando}`);
    const { exe, args } = parseComando(comando);
    const corrida = await runChild({ ...construirLanzamiento(exe, args), cwd, env, timeoutMs });
    const evaluacion = evaluarComando({ comando, corrida, salidaMax });
    resultados.push(evaluacion);
    log(`  → ${evaluacion.resultado} (${evaluacion.duracion_s.toFixed(1)} s)`);
  }
  return resultados;
}

/**
 * Copia los archivos de aceptación al clon (después del agente y de los gates).
 * Origen y destino se validan contra la carpeta de la tarea y el clon.
 */
export function inyectarAceptacion({ tareaDir, clonDir, archivos }) {
  const inyectados = [];
  for (const relativo of archivos) {
    if (path.isAbsolute(relativo)) {
      throw new Error(`ruta absoluta no permitida en aceptación: ${relativo}`);
    }
    const origen = assertInside(tareaDir, path.resolve(tareaDir, relativo), "aceptación origen");
    if (!fs.existsSync(origen)) throw new Error(`no existe el archivo de aceptación: ${origen}`);
    const destino = assertInside(clonDir, path.resolve(clonDir, relativo), "aceptación destino");
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.copyFileSync(origen, destino);
    inyectados.push(relativo);
  }
  return inyectados;
}

export async function ejecutarAceptacion({ tarea, tareaDir, clon, entorno }) {
  const inyectados = inyectarAceptacion({
    tareaDir,
    clonDir: clon,
    archivos: tarea.aceptacion.archivos,
  });
  log(`aceptación inyectada en el clon: ${inyectados.join(", ")}`);
  const timeoutMs = (tarea.aceptacion.timeout_min ?? 8) * 60 * 1000;
  const comandos = await correrComandos({
    comandos: tarea.aceptacion.comandos,
    cwd: clon,
    env: entorno,
    timeoutMs,
    salidaMax: 4000,
  });
  const pass = comandos.length > 0 && comandos.every((comando) => comando.resultado === "pass");
  const fallidos = comandos.filter((comando) => comando.resultado !== "pass");
  const detalle = pass
    ? "todos los comandos de la aceptación terminaron en 0"
    : `fallaron ${fallidos.length}/${comandos.length}: ${fallidos.map((c) => c.comando).join("; ")}`;
  return {
    pass,
    detalle,
    comandos: comandos.map(({ comando, exit_code, duracion_s, motivo, detalle: salida_tail }) => ({
      comando,
      exit_code,
      duracion_s,
      motivo,
      salida_tail,
    })),
  };
}

export async function versionDelCli(tool, entorno) {
  const lanzamiento = construirLanzamiento(validarToken(tool, "agente.tool"), ["--version"]);
  const corrida = await runChild({
    ...lanzamiento,
    cwd: TEMP_ROOT,
    env: entorno,
    timeoutMs: 60 * 1000,
  });
  if (corrida.error || corrida.exitCode !== 0) return null;
  return corrida.stdout.trim().split(/\r?\n/)[0] || null;
}

export function validarRunFlags(flags) {
  if (!Number.isInteger(flags.run) || flags.run < 1)
    throw new Error("falta --run <n> (entero ≥ 1)");
}

export async function prepararClonConReanudacion({ raiz, clon, tarea, entorno, flags }) {
  const existe = fs.existsSync(clon) && fs.readdirSync(clon).length > 0;
  if (existe && !flags.resume) {
    throw new Error(
      `el clon ya existe; para continuar la misma corrida usa --resume <session-id>: ${clon}`,
    );
  }
  if (existe) {
    log(`reutilizando clon para reanudación neutral: ${clon}`);
    return;
  }
  await prepararClonCompleto({ raiz, destino: clon, baseCommit: tarea.base_commit, entorno });
}
