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

import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generarInformes } from "./report.mjs";
import { BaselineSchema, ResultadoSchema, TareaSchema } from "./schema.mjs";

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
const TIMEOUT_INSTALL_MS = 15 * 60 * 1000;
const TIMEOUT_GATE_MS = 10 * 60 * 1000;
const MAX_CAPTURA = 256 * 1024;
const TAIL_DETALLE = 2000;

const log = (mensaje) => console.log(`[evals] ${mensaje}`);

const tail = (texto, limite = TAIL_DETALLE) => {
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

/** Resuelve el agente efectivo combinando task.json con overrides --tool/--model/--flag. */
function adapterFor(tool) {
  const adapter = AGENT_ADAPTERS[tool];
  if (!adapter) {
    throw new Error(
      `agente "${tool}" no soportado (soportados: ${Object.keys(AGENT_ADAPTERS).join(", ")})`,
    );
  }
  return adapter;
}

function cambiaDeTool(flags, task) {
  return Boolean(flags.tool && flags.tool !== task.agente.tool);
}

/** Modelo y flags base: los del adaptador si se cambió de tool, si no los de task.json. */
function agentDefaults(task, adapter, cambioTool) {
  return cambioTool
    ? { model: adapter.defaultModel, flags: adapter.defaultFlags }
    : { model: task.agente.model, flags: task.agente.flags };
}

function explicitFlagsDe(flags) {
  return flags.agentFlags?.length ? flags.agentFlags : null;
}

export function resolveEffectiveAgent(task, flags = {}) {
  const tool = flags.tool ?? task.agente.tool;
  const defaults = agentDefaults(task, adapterFor(tool), cambiaDeTool(flags, task));
  return {
    tool,
    model: flags.model ?? defaults.model,
    flags: explicitFlagsDe(flags) ?? defaults.flags,
  };
}

/**
 * Construye la línea de comandos del agente a partir del adaptador configurado.
 */
/** Valida tool, modelo, flags y --resume como tokens seguros antes de armar el comando. */
function validarAgente(task, resume) {
  const tool = validarToken(task.agente.tool, "agente.tool");
  const model = validarToken(task.agente.model, "agente.model");
  for (const flag of task.agente.flags) validarToken(flag, "agente.flags");
  if (resume) validarToken(resume, "--resume");
  return { tool, model };
}

export function buildAgentCommand({ task, sessionId, resume = null, usdRestante = null }) {
  const { tool, model } = validarAgente(task, resume);
  const adapter = adapterFor(tool);
  const usd = usdRestante ?? task.presupuesto.usd;
  return {
    tool,
    args: adapter.buildArgs({ model, usd, sessionId, resume, flags: task.agente.flags }),
  };
}

/**
 * Interpreta stdout de `claude --print --output-format json`. Si hay líneas
 * previas (avisos), busca el último bloque JSON válido. Campos ausentes → null.
 */
/** Saca el primer JSON válido del texto: completo primero, luego desde la última línea "{". */
function parseJsonWithFallback(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    // La salida puede traer líneas previas; probar desde cada "{" hacia abajo.
    const lineas = texto.split(/\r?\n/);
    for (let i = lineas.length - 1; i >= 0; i--) {
      if (!lineas[i].trimStart().startsWith("{")) continue;
      try {
        return JSON.parse(lineas.slice(i).join("\n"));
      } catch {
        // seguir con la línea anterior
      }
    }
    return null;
  }
}

const vacioSalida = () => ({
  json: null,
  sessionId: null,
  tokensEntrada: null,
  tokensSalida: null,
  costoUsd: null,
  detenidoPor: null,
  completion: false,
});

function textoDe(stdout) {
  return typeof stdout === "string" ? stdout.trim() : "";
}

function esObjetoPlano(valor) {
  return Boolean(valor && typeof valor === "object" && !Array.isArray(valor));
}

/** Un evento JSONL; avisos, texto suelto o JSON inválido entre eventos → null. */
function eventoDeLinea(linea) {
  const limpia = linea.trim();
  if (!limpia.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(limpia);
    return esObjetoPlano(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseJsonLines(stdout) {
  const texto = textoDe(stdout);
  if (!texto) return [];
  return texto
    .split(/\r?\n/)
    .map(eventoDeLinea)
    .filter((evento) => evento !== null);
}

function objetoJsonDe(texto) {
  const json = parseJsonWithFallback(texto);
  return esObjetoPlano(json) ? json : null;
}

function usoDe(json) {
  return typeof json.usage === "object" && json.usage !== null ? json.usage : {};
}

function detencionDe(json) {
  if (json.subtype === "error_max_budget_usd") return "presupuesto";
  return json.is_error ? "error" : null;
}

function textoONulo(valor) {
  return typeof valor === "string" ? valor : null;
}

function enteroONulo(valor) {
  return Number.isInteger(valor) ? valor : null;
}

function numeroONulo(valor) {
  return typeof valor === "number" ? valor : null;
}

export function parseClaudeOutput(stdout) {
  const texto = textoDe(stdout);
  if (!texto) return vacioSalida();
  const json = objetoJsonDe(texto);
  if (!json) return vacioSalida();
  const usage = usoDe(json);
  return {
    json,
    sessionId: textoONulo(json.session_id),
    tokensEntrada: enteroONulo(usage.input_tokens),
    tokensSalida: enteroONulo(usage.output_tokens),
    costoUsd: numeroONulo(json.total_cost_usd),
    detenidoPor: detencionDe(json),
    completion: json.subtype === "success" && !json.is_error,
  };
}

function acumularTokens(estado, input, output) {
  if (Number.isInteger(input)) {
    estado.tokensEntrada += input;
    estado.conTokens = true;
  }
  if (Number.isInteger(output)) {
    estado.tokensSalida += output;
    estado.conTokens = true;
  }
}

function esCostoValido(costo) {
  return typeof costo === "number" && Number.isFinite(costo);
}

function acumularPasoOpenCode(estado, part) {
  if (typeof part.reason === "string") estado.lastStepReason = part.reason;
  acumularTokens(estado, part.tokens?.input, part.tokens?.output);
  if (esCostoValido(part.cost)) {
    estado.costoTotal += part.cost;
    estado.conCosto = true;
  }
}

function codigoDeError(error) {
  return typeof error?.name === "string" ? error.name : "error";
}

/** Prioridad: data.message, luego message, luego el código. */
function mensajeDeError(error, codigo) {
  if (!error) return codigo;
  return error.data?.message ?? error.message ?? codigo;
}

function aplicarErrorOpenCode(estado, error) {
  const codigo = codigoDeError(error);
  estado.lastErrorCode = codigo;
  estado.lastErrorMsg = mensajeDeError(error, codigo);
}

/** Tokens solo si algún evento los reportó; si no, null (no 0). */
function tokensDe(estado) {
  return estado.conTokens
    ? { entrada: estado.tokensEntrada, salida: estado.tokensSalida }
    : { entrada: null, salida: null };
}

function crearSalidaEventos({ eventos, errorMsg, errorCode, estado, costoUsd, completion }) {
  const json = { events: eventos };
  if (errorCode) json.api_error_code = errorCode;
  if (errorMsg) json.result = errorMsg;
  const tokens = tokensDe(estado);
  return {
    json,
    sessionId: estado.sessionId,
    tokensEntrada: tokens.entrada,
    tokensSalida: tokens.salida,
    costoUsd,
    detenidoPor: errorMsg ? "error" : null,
    completion,
  };
}

export function parseOpenCodeOutput(stdout) {
  const eventos = parseJsonLines(stdout);
  if (eventos.length === 0) return vacioSalida();
  const estado = {
    sessionId: null,
    tokensEntrada: 0,
    tokensSalida: 0,
    conTokens: false,
    costoTotal: 0,
    conCosto: false,
    lastStepReason: null,
    lastErrorCode: null,
    lastErrorMsg: null,
  };
  for (const evt of eventos) aplicarEventoOpenCode(estado, evt);
  return crearSalidaEventos({
    eventos,
    errorMsg: estado.lastErrorMsg,
    errorCode: estado.lastErrorCode,
    estado,
    costoUsd: costoFinalOpenCode(estado),
    completion: estado.lastErrorMsg === null && estado.lastStepReason === "stop",
  });
}

function aplicarEventoOpenCode(estado, evt) {
  if (typeof evt.sessionID === "string") estado.sessionId = evt.sessionID;
  if (evt.type === "error") aplicarErrorOpenCode(estado, evt.error);
  else if (evt.type === "step_finish" && evt.part) acumularPasoOpenCode(estado, evt.part);
}

/** Costo sumado, redondeado a 6 decimales; null si ningún paso lo reportó. */
function costoFinalOpenCode(estado) {
  return estado.conCosto ? Number(estado.costoTotal.toFixed(6)) : null;
}

// Map (no objeto literal): un `type` como "__proto__" o "constructor" no resuelve a nada.
const EVENTOS_CODEX = new Map([
  [
    "thread.started",
    (estado, evt) => {
      if (typeof evt.thread_id === "string") estado.sessionId = evt.thread_id;
    },
  ],
  [
    "turn.completed",
    (estado, evt) => {
      estado.completedTurns += 1;
      acumularTokens(estado, evt.usage?.input_tokens, evt.usage?.output_tokens);
    },
  ],
  [
    "turn.failed",
    (estado, evt) => {
      estado.lastError = typeof evt.error?.message === "string" ? evt.error.message : "turn.failed";
    },
  ],
]);

function aplicarEventoCodex(estado, evt) {
  EVENTOS_CODEX.get(evt.type)?.(estado, evt);
}

export function parseCodexOutput(stdout) {
  const eventos = parseJsonLines(stdout);
  if (eventos.length === 0) return vacioSalida();
  const estado = {
    sessionId: null,
    tokensEntrada: 0,
    tokensSalida: 0,
    conTokens: false,
    completedTurns: 0,
    lastError: null,
  };
  for (const evt of eventos) aplicarEventoCodex(estado, evt);
  return crearSalidaEventos({
    eventos,
    errorMsg: estado.lastError,
    errorCode: null,
    estado,
    costoUsd: null,
    completion: estado.lastError === null && estado.completedTurns > 0,
  });
}

const AGENT_ADAPTERS = {
  claude: {
    defaultModel: "claude-sonnet-4-5",
    defaultFlags: ["--permission-mode", "bypassPermissions", "--permission-prompts", "none"],
    buildArgs: ({ model, usd, sessionId, resume, flags }) => [
      "--print",
      "--output-format",
      "json",
      "--model",
      model,
      "--max-budget-usd",
      String(usd),
      ...(resume ? ["--resume", resume] : ["--session-id", sessionId]),
      ...flags,
    ],
    parseOutput: parseClaudeOutput,
  },
  opencode: {
    defaultModel: "google/gemini-2.5-flash",
    defaultFlags: ["--auto", "--pure"],
    buildArgs: ({ model, resume, flags }) => [
      "run",
      "--format",
      "json",
      "--model",
      model,
      ...(resume ? ["--session", resume] : []),
      ...flags,
    ],
    parseOutput: parseOpenCodeOutput,
  },
  codex: {
    defaultModel: "gpt-5-codex",
    defaultFlags: ["--sandbox", "workspace-write"],
    buildArgs: ({ model, resume, flags }) => [
      ...(resume ? ["exec", "resume", resume] : ["exec"]),
      "--json",
      "--model",
      model,
      ...flags,
    ],
    parseOutput: parseCodexOutput,
  },
};

export function parseAgentOutput(tool, stdout) {
  return (AGENT_ADAPTERS[tool]?.parseOutput ?? parseClaudeOutput)(stdout);
}

/** Totales de `git diff --cached --numstat` (líneas binarias cuentan 0). */
export function parseNumstat(texto) {
  let archivos = 0;
  let inserciones = 0;
  let eliminaciones = 0;
  for (const linea of (texto ?? "").split(/\r?\n/)) {
    if (!linea.trim()) continue;
    const [a, b] = linea.split("\t");
    const numero = (valor) => (/^\d+$/.test(valor) ? Number(valor) : 0);
    archivos += 1;
    inserciones += numero(a);
    eliminaciones += numero(b);
  }
  return { archivos, inserciones, eliminaciones };
}

/** Nivel de la corrida según spec §3 (A–D). `C` solo con intervención humana. */
export function computeLevel({ aceptacionPass, gates, reanudaciones, intervenciones }) {
  const gatesOk = gates.every((gate) => gate.resultado !== "fail");
  if (!aceptacionPass || !gatesOk) return "D";
  if (intervenciones.length > 0) return "C";
  return reanudaciones >= 1 ? "B" : "A";
}

/**
 * Estado explícito de la corrida. Precedencia (de mayor a menor jerarquía
 * operativa): infraestructura → timeout → presupuesto → incomplete →
 * not_executed → failed → passed. Distingue el fallo real del ruido operativo;
 * el `nivel` A–D no cambia (spec §3).
 */
function motivosFallidosDe(gates, aceptacion) {
  return [
    ...gates.filter((gate) => gate.resultado !== "pass").map((gate) => gate.motivo),
    ...aceptacion.comandos
      .filter((comando) => comando.exit_code !== 0)
      .map((comando) => comando.motivo),
  ];
}

/** Estados de la propia salida del agente (error de API, presupuesto, sin terminar). */
function estadoDeSalida(salida) {
  if (salida.detenidoPor === "error") return "infrastructure_error";
  if (salida.detenidoPor === "presupuesto") return "budget_exceeded";
  if (!salida.completion) return "incomplete";
  return null;
}

/** Ruido operativo, de mayor a menor: infraestructura → timeout → salida del agente. */
function estadoOperativo(corrida, salida, motivos) {
  const hayInfra = motivos.some((motivo) => motivo === "spawn" || motivo === "signal");
  if (corrida.error || hayInfra) return "infrastructure_error";
  if (corrida.timedOut || motivos.includes("timeout")) return "timeout";
  return estadoDeSalida(salida);
}

/** Resultado real de la verificación, cuando no hubo ruido operativo. */
function estadoDeVerificacion(gates, aceptacion) {
  if (gates.length === 0 || aceptacion.comandos.length === 0) return "not_executed";
  if (gates.some((gate) => gate.resultado !== "pass") || !aceptacion.pass) return "failed";
  return "passed";
}

export function computeEstado({ corrida, salida, gates, aceptacion }) {
  const motivos = motivosFallidosDe(gates, aceptacion);
  return estadoOperativo(corrida, salida, motivos) ?? estadoDeVerificacion(gates, aceptacion);
}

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

function runChild({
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
    let child;
    try {
      child = spawn(comando, args, {
        cwd,
        env,
        shell,
        stdio: [entrada === null ? "ignore" : "pipe", "pipe", "pipe"],
        windowsHide: true,
        detached: process.platform !== "win32",
      });
    } catch (error) {
      resolve({
        exitCode: null,
        timedOut: false,
        error: error.message,
        stdout: "",
        stderr: "",
        duracionMs: 0,
      });
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const acumular = (previo, trozo) => {
      const texto = previo + trozo;
      return texto.length > MAX_CAPTURA ? texto.slice(texto.length - MAX_CAPTURA) : texto;
    };
    child.stdout?.on("data", (trozo) => {
      stdout = acumular(stdout, String(trozo));
    });
    child.stderr?.on("data", (trozo) => {
      stderr = acumular(stderr, String(trozo));
    });
    const temporizador = timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          matarArbol(child);
        }, timeoutMs)
      : null;
    if (entrada !== null && child.stdin) {
      child.stdin.on("error", () => {});
      child.stdin.write(entrada);
      child.stdin.end();
    }
    const finalizar = (extra) => {
      if (temporizador) clearTimeout(temporizador);
      resolve({
        exitCode: null,
        timedOut,
        error: null,
        stdout,
        stderr,
        duracionMs: Date.now() - inicio,
        ...extra,
      });
    };
    child.on("error", (error) => finalizar({ error: error.message }));
    child.on("close", (code, signal) => finalizar({ exitCode: code, signal }));
  });
}

const ejecutarExe = (comando, args, opciones) =>
  runChild({ comando, args, shell: false, ...opciones });

const git = (clon, args, entorno) =>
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
  if (plataforma === "win32") {
    return { comando: comspec || "cmd.exe", args: ["/d", "/s", "/c", exe, ...args] };
  }
  return { comando: exe, args };
}

const PASO_OK = (nombre, corrida) => {
  if (corrida.error || corrida.timedOut || corrida.exitCode !== 0) {
    const causa = corrida.error ?? (corrida.timedOut ? "timeout" : `exit ${corrida.exitCode}`);
    throw new Error(`${nombre} falló (${causa}): ${tail(corrida.stderr || corrida.stdout)}`);
  }
};

function intervencionDe(valor) {
  const separador = valor.indexOf(":");
  if (separador === -1) return { tipo: valor, minuto: null, nota: "" };
  return {
    tipo: valor.slice(0, separador),
    minuto: null,
    nota: valor.slice(separador + 1).trim(),
  };
}

/** Cada bandera consume exactamente un valor; la tabla evita un switch de 13 ramas. */
const MANEJADORES = {
  "--task": (flags, valor) => {
    flags.task = valor;
  },
  "--tool": (flags, valor) => {
    flags.tool = valor;
  },
  "--model": (flags, valor) => {
    flags.model = valor;
  },
  "--flag": (flags, valor) => flags.agentFlags.push(valor),
  "--experimento": (flags, valor) => {
    flags.experimento = valor;
  },
  "--run": (flags, valor) => {
    flags.run = Number(valor);
  },
  "--resume": (flags, valor) => {
    flags.resume = valor;
  },
  "--usd-restante": (flags, valor) => {
    flags.usdRestante = Number(valor);
  },
  "--reanudaciones": (flags, valor) => {
    flags.reanudaciones = Number(valor);
  },
  "--incidencia": (flags, valor) => flags.incidencias.push(valor),
  "--intervencion": (flags, valor) => flags.intervenciones.push(intervencionDe(valor)),
  "--repo": (flags, valor) => {
    flags.repo = valor;
  },
};

function manejadorDe(bandera) {
  return Object.hasOwn(MANEJADORES, bandera) ? MANEJADORES[bandera] : null;
}

function valorDe(argv, indice, bandera) {
  if (indice >= argv.length) throw new Error(`falta el valor de ${bandera}`);
  return argv[indice];
}

export function parseFlags(argv) {
  const flags = { intervenciones: [], incidencias: [], agentFlags: [] };
  for (let i = 0; i < argv.length; i += 2) {
    const manejador = manejadorDe(argv[i]);
    if (!manejador) throw new Error(`bandera desconocida: ${argv[i]}`);
    manejador(flags, valorDe(argv, i + 1, argv[i]));
  }
  return flags;
}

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

async function prepararClonCompleto({ raiz, destino, baseCommit, entorno }) {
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

async function capturarDiff(clon, entorno) {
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

async function correrComandos({ comandos, cwd, env, timeoutMs, salidaMax = TAIL_DETALLE }) {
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

async function ejecutarAceptacion({ tarea, tareaDir, clon, entorno }) {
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

async function versionDelCli(tool, entorno) {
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

function validarRunFlags(flags) {
  if (!Number.isInteger(flags.run) || flags.run < 1)
    throw new Error("falta --run <n> (entero ≥ 1)");
}

async function prepararClonConReanudacion({ raiz, clon, tarea, entorno, flags }) {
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

function detenidoPorDe(corrida, salida) {
  if (corrida.timedOut) return "tiempo";
  if (corrida.error) return "error";
  return salida.detenidoPor;
}

function reanudacionesDe(flags) {
  return flags.reanudaciones ?? (flags.resume ? 1 : 0);
}

export function debeOmitirVerificacion({ corrida, detenidoPor }) {
  return Boolean(corrida?.error || detenidoPor === "error");
}

function prefijoErrorCli(json) {
  const codigo = typeof json?.api_error_code === "string" ? json.api_error_code : null;
  return codigo ? `error del CLI/API (${codigo})` : "error del CLI/API";
}

function detalleErrorCli(json) {
  return typeof json?.result === "string" ? tail(json.result, 300) : "";
}

function notaErrorCli(json) {
  const detalle = detalleErrorCli(json);
  return detalle ? `${prefijoErrorCli(json)}: ${detalle}` : prefijoErrorCli(json);
}

function salidaIlegible(corrida, salida) {
  return salida.json === null && corrida.stdout.trim() !== "";
}

export function notasDe(corrida, salida) {
  if (salidaIlegible(corrida, salida)) {
    return "la salida del CLI no pudo interpretarse como JSON; el clon queda como evidencia";
  }
  if (salida.detenidoPor === "error") return notaErrorCli(salida.json);
  if (salida.json && salida.costoUsd === null) return "el CLI no reportó costo en USD";
  return "";
}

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
