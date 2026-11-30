/**
 * @file run.mjs
 * @description Motor de evals (spec §4.2 y §4.3).
 *
 * Modos:
 *   run       corrida completa: clon aislado → agente → diff → gates → aceptación → result.json
 *   validate  solo aceptación sobre un clon pristine de la base (debe fallar = rojo confirmado)
 *   baseline  gates de referencia sobre un clon pristine (sin agente)
 *   report    genera evals/reports/<experimento>.md desde evals/results/
 *
 * Reglas del runner:
 *   - trabaja siempre sobre un clon temporal, nunca sobre el repo de trabajo;
 *   - valida rutas antes de copiar (assertInside);
 *   - en Windows mata el árbol de procesos completo al agotar el tiempo;
 *   - registra la línea de comandos efectiva y el entorno (sin secretos);
 *   - el tope de tiempo es del runner (2.1.291 no tiene --max-turns) y el de
 *     costo va en el CLI (--max-budget-usd, solo funciona con --print).
 */

// API pública histórica (tests y otros scripts importan desde run.mjs).
export { buildAgentCommand, parseAgentOutput, resolveEffectiveAgent } from "./lib/agente.mjs";
export { cargarTarea, inyectarAceptacion, resolverRaiz } from "./lib/clon.mjs";
export { assertInside, resumenEntorno, sanitizeEnv, TEMP_ROOT } from "./lib/comun.mjs";
export { computeEstado, computeLevel, debeOmitirVerificacion, notasDe } from "./lib/estado.mjs";
export { parseFlags } from "./lib/flags.mjs";
export { construirLanzamiento, parseComando, validarToken } from "./lib/procesos.mjs";
export {
  parseClaudeOutput,
  parseCodexOutput,
  parseNumstat,
  parseOpenCodeOutput,
} from "./lib/salidas.mjs";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentCommand, parseAgentOutput, resolveEffectiveAgent } from "./lib/agente.mjs";
import {
  capturarDiff,
  cargarTarea,
  correrComandos,
  ejecutarAceptacion,
  prepararClonCompleto,
  prepararClonConReanudacion,
  resolverRaiz,
  validarRunFlags,
  versionDelCli,
} from "./lib/clon.mjs";
import {
  assertInside,
  log,
  resumenEntorno,
  sanitizeEnv,
  TEMP_ROOT,
  TIMEOUT_GATE_MS,
} from "./lib/comun.mjs";
import {
  computeEstado,
  computeLevel,
  debeOmitirVerificacion,
  detenidoPorDe,
  notasDe,
  reanudacionesDe,
} from "./lib/estado.mjs";
import { parseFlags } from "./lib/flags.mjs";
import { construirLanzamiento, runChild } from "./lib/procesos.mjs";
import { generarInformes } from "./report.mjs";
import { BaselineSchema, ResultadoSchema } from "./schema.mjs";

// ————— Piezas puras de la corrida (modoRun queda como orquestador) —————

export const ACEPTACION_OMITIDA = Object.freeze({
  pass: false,
  detalle: "omitida por error de CLI/API o infraestructura del agente",
  comandos: [],
});

/** Un ENOENT al lanzar significa que el CLI no está instalado: error claro, no corrida fallida. */
export function assertCliEncontrado(tool, corrida) {
  if (!corrida.error || !/ENOENT/.test(corrida.error)) return;
  throw new Error(`no se encontró el CLI "${tool}" en PATH (${corrida.error})`);
}

const guion = (valor) => valor ?? "—";

export function lineaAgenteTerminado(corrida, detenidoPor, salida) {
  return `agente terminado: exit=${guion(corrida.exitCode)} · detenido_por=${guion(detenidoPor)} · costo=${guion(salida.costoUsd)} USD`;
}

/** Terminó de verdad solo si el CLI lo dice y no hubo timeout ni error de proceso. */
export function completionDe(corrida, salida) {
  return Boolean(salida.completion) && !corrida.timedOut && !corrida.error;
}

/** Gates y aceptación; si la verificación se omite no se lanza ningún proceso. */
export async function verificarCorrida({ omitir, tarea, tareaDir, clon, entorno }) {
  if (omitir) {
    log("error de CLI/infraestructura detectado: se omiten gates y aceptación");
    return { gates: [], aceptacion: ACEPTACION_OMITIDA };
  }
  const gates = await correrComandos({
    comandos: tarea.gates,
    cwd: clon,
    env: entorno,
    timeoutMs: TIMEOUT_GATE_MS,
  });
  const aceptacion = await ejecutarAceptacion({ tarea, tareaDir, clon, entorno });
  return { gates, aceptacion };
}

export function lineaResumenRun({ run, estado, nivel, aceptacion, gates }) {
  const verdes = gates.filter((gate) => gate.resultado === "pass").length;
  const color = aceptacion.pass ? "verde" : "roja";
  return `run-${run} listo: estado ${estado} · nivel ${nivel} · aceptación ${color} · gates ${verdes}/${gates.length}`;
}

async function modoRun(flags) {
  const raiz = resolverRaiz(flags.repo);
  const { tarea, tareaDir } = cargarTarea(raiz, flags.task);
  const agente = resolveEffectiveAgent(tarea, flags);
  const tareaEfectiva = { ...tarea, agente };
  const experimento = flags.experimento ?? tarea.id;
  validarRunFlags(flags);
  const prompt = fs.readFileSync(path.join(tareaDir, "prompt.md"), "utf8");

  const entorno = sanitizeEnv(process.env);
  const clon = assertInside(
    TEMP_ROOT,
    path.join(TEMP_ROOT, experimento, `run-${flags.run}`),
    "clon",
  );
  await prepararClonConReanudacion({
    raiz,
    clon,
    tarea: tareaEfectiva,
    entorno,
    flags,
  });

  const version = await versionDelCli(agente.tool, entorno);
  const sessionId = crypto.randomUUID();
  const { tool, args } = buildAgentCommand({
    task: tareaEfectiva,
    sessionId,
    resume: flags.resume,
    usdRestante: flags.usdRestante,
  });
  const comandoEfectivo = [tool, ...args].join(" ");
  log(`agente (${version ?? "versión desconocida"}): ${comandoEfectivo}`);
  const inicio = new Date().toISOString();
  const t0 = Date.now();
  const corrida = await runChild({
    ...construirLanzamiento(tool, args),
    cwd: clon,
    env: entorno,
    timeoutMs: tareaEfectiva.presupuesto.minutos * 60 * 1000,
    entrada: prompt,
  });
  assertCliEncontrado(tool, corrida);
  const duracionMin = (Date.now() - t0) / 60000;
  const salida = parseAgentOutput(tool, corrida.stdout);
  const detenidoPor = detenidoPorDe(corrida, salida);
  log(lineaAgenteTerminado(corrida, detenidoPor, salida));

  const diff = await capturarDiff(clon, entorno);
  log(`diff: ${diff.archivos} archivos, +${diff.inserciones}/−${diff.eliminaciones}`);
  const { gates, aceptacion } = await verificarCorrida({
    omitir: debeOmitirVerificacion({ corrida, detenidoPor }),
    tarea,
    tareaDir,
    clon,
    entorno,
  });
  const reanudaciones = reanudacionesDe(flags);
  const nivel = computeLevel({
    aceptacionPass: aceptacion.pass,
    gates,
    reanudaciones,
    intervenciones: flags.intervenciones,
  });
  const estado = computeEstado({ corrida, salida, gates, aceptacion });

  const resultado = {
    experimento,
    run: flags.run,
    task_id: tarea.id,
    base_commit: tarea.base_commit,
    agente: { tool, version, model: agente.model, flags: agente.flags },
    inicio,
    fin: new Date().toISOString(),
    duracion_min: Number(duracionMin.toFixed(2)),
    presupuesto: tarea.presupuesto,
    clon,
    comando_efectivo: comandoEfectivo,
    entorno_resumen: resumenEntorno(),
    agente_resultado: {
      exit_code: corrida.exitCode,
      tokens_entrada: salida.tokensEntrada,
      tokens_salida: salida.tokensSalida,
      costo_usd: salida.costoUsd,
      detenido_por: detenidoPor,
      completion: completionDe(corrida, salida),
      session_json: salida.json,
    },
    gates,
    aceptacion,
    diff,
    intervenciones: flags.intervenciones,
    incidencias_plataforma: flags.incidencias,
    reanudaciones,
    nivel,
    estado,
    notas: notasDe(corrida, salida),
  };
  ResultadoSchema.parse(resultado);

  const destino = assertInside(
    path.join(raiz, "evals", "results"),
    path.join(raiz, "evals", "results", experimento, `run-${flags.run}`, "result.json"),
    "resultado",
  );
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, `${JSON.stringify(resultado, null, 2)}\n`, "utf8");
  log(lineaResumenRun({ run: flags.run, estado, nivel, aceptacion, gates }));
  log(`resultado: ${destino}`);
  log(`clon (evidencia): ${clon}`);
  return 0;
}

async function modoValidar(flags) {
  const raiz = resolverRaiz(flags.repo);
  const { tarea, tareaDir } = cargarTarea(raiz, flags.task);
  const entorno = sanitizeEnv(process.env);
  const clon = assertInside(TEMP_ROOT, path.join(TEMP_ROOT, tarea.id, "validate"), "clon");
  if (fs.existsSync(clon) && fs.readdirSync(clon).length > 0) {
    throw new Error(`el clon de validación ya existe; elimínalo para repetir: ${clon}`);
  }
  await prepararClonCompleto({ raiz, destino: clon, baseCommit: tarea.base_commit, entorno });
  const aceptacion = await ejecutarAceptacion({ tarea, tareaDir, clon, entorno });
  log(`clon de validación (evidencia): ${clon}`);
  if (aceptacion.pass) {
    console.error(
      "[evals] ROJO NO CONFIRMADO: la aceptación pasó en la base pristine; la tarea no discrimina",
    );
    return 1;
  }
  console.log("[evals] ROJO CONFIRMADO: la aceptación falla en la base pristine");
  return 0;
}

async function modoBaseline(flags) {
  const raiz = resolverRaiz(flags.repo);
  const { tarea } = cargarTarea(raiz, flags.task);
  const experimento = flags.experimento ?? tarea.id;
  const entorno = sanitizeEnv(process.env);
  const clon = assertInside(TEMP_ROOT, path.join(TEMP_ROOT, experimento, "baseline"), "clon");
  const inicio = new Date().toISOString();
  await prepararClonCompleto({ raiz, destino: clon, baseCommit: tarea.base_commit, entorno });
  const gates = await correrComandos({
    comandos: tarea.gates,
    cwd: clon,
    env: entorno,
    timeoutMs: TIMEOUT_GATE_MS,
  });
  const baseline = {
    experimento,
    base_commit: tarea.base_commit,
    inicio,
    fin: new Date().toISOString(),
    gates,
    notas: "",
  };
  BaselineSchema.parse(baseline);
  const destino = assertInside(
    path.join(raiz, "evals", "results"),
    path.join(raiz, "evals", "results", experimento, "baseline.json"),
    "baseline",
  );
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, `${JSON.stringify(baseline, null, 2)}\n`, "utf8");
  log(`baseline listo: ${destino}`);
  log(`clon (evidencia): ${clon}`);
  return 0;
}

function modoReport(flags) {
  const raiz = resolverRaiz(flags.repo);
  const escritos = generarInformes({ root: raiz, experimento: flags.experimento });
  if (escritos.length === 0) {
    console.error("[evals] no hay resultados que informar en evals/results/");
    return 1;
  }
  for (const archivo of escritos) log(`informe: ${archivo}`);
  return 0;
}

const USO = `uso: node scripts/evals/run.mjs <run|validate|baseline|report> [opciones]

  run        corrida completa: clon aislado → agente → diff → gates → aceptación → result.json
  validate   solo aceptación sobre un clon pristine de la base (debe fallar = rojo)
  baseline   gates de referencia sobre un clon pristine (sin agente)
  report     genera evals/reports/<experimento>.md desde evals/results/

opciones:
  --task <id>                 tarea en evals/tasks/<id> (run, validate, baseline)
  --tool <nombre>             sobrescribe el CLI del agente: claude, opencode o codex (run)
  --model <modelo>            sobrescribe el modelo del agente, p. ej. google/gemini-2.5-flash (run)
  --flag <bandera>            bandera extra del CLI (repetible, reemplaza defaults; run)
  --experimento <nombre>      carpeta de resultados (por defecto: id de la tarea)
  --run <n>                   número de corrida ≥ 1 (run)
  --resume <session-id>       reanudación neutral de una corrida en curso (run)
  --usd-restante <monto>      presupuesto restante para la reanudación (run)
  --reanudaciones <n>         reanudaciones neutras usadas (run)
  --intervencion "tipo:nota"  intervención humana correctiva (repetible; run)
  --incidencia "nota"         incidencia de plataforma (repetible; run)
  --repo <ruta>               raíz del repositorio (por defecto: cwd)
`;

function mostrarUso(codigo) {
  console.log(USO);
  return codigo;
}

// Los modos reales parsean flags y preparan el directorio de clones; la ayuda no.
const conClones = (modo) => (resto) => {
  fs.mkdirSync(TEMP_ROOT, { recursive: true });
  return modo(parseFlags(resto));
};

const MODOS = {
  run: conClones(modoRun),
  validate: conClones(modoValidar),
  baseline: conClones(modoBaseline),
  report: conClones(modoReport),
  "--help": () => mostrarUso(0),
  "-h": () => mostrarUso(0),
};

export async function main(argv = process.argv.slice(2)) {
  const [modo, ...resto] = argv;
  if (!modo) return mostrarUso(2);
  if (!Object.hasOwn(MODOS, modo)) {
    console.error(`[evals] modo desconocido: ${modo}
`);
    console.error(USO);
    return 2;
  }
  return MODOS[modo](resto);
}

const esPrincipal =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (esPrincipal) {
  main()
    .then((codigo) => {
      process.exitCode = codigo;
    })
    .catch((error) => {
      console.error(`[evals] error: ${error.message}`);
      process.exitCode = 1;
    });
}
