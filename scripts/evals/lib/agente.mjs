/**
 * @file agente.mjs
 * @description Resolución del agente (CLI, modelo, flags) y línea de comandos efectiva.
 * Extraído de scripts/evals/run.mjs; run.mjs reexporta la API pública.
 */

import { validarToken } from "./procesos.mjs";
import { parseClaudeOutput, parseCodexOutput, parseOpenCodeOutput } from "./salidas.mjs";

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
