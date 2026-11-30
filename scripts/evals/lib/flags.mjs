/**
 * @file flags.mjs
 * @description Parseo de las opciones de línea de comandos del runner.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import { tail } from "./comun.mjs";

/** Motivo por el que un paso falló, o null si terminó bien. */
export function causaDeFallo(corrida) {
  if (corrida.error) return corrida.error;
  if (corrida.timedOut) return "timeout";
  return corrida.exitCode === 0 ? null : `exit ${corrida.exitCode}`;
}

export const PASO_OK = (nombre, corrida) => {
  const causa = causaDeFallo(corrida);
  if (!causa) return;
  throw new Error(`${nombre} falló (${causa}): ${tail(corrida.stderr || corrida.stdout)}`);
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
