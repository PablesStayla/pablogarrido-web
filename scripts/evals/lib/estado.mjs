/**
 * @file estado.mjs
 * @description Nivel, estado y notas de una corrida a partir de su evidencia.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import { tail } from "./comun.mjs";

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

export function detenidoPorDe(corrida, salida) {
  if (corrida.timedOut) return "tiempo";
  if (corrida.error) return "error";
  return salida.detenidoPor;
}

export function reanudacionesDe(flags) {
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
