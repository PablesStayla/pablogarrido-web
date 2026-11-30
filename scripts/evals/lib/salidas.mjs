/**
 * @file salidas.mjs
 * @description Interpretación de la salida JSON de cada CLI de agente y del numstat de git.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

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
