/**
 * Verifica la consistencia de la configuración multiagente del repositorio:
 * AGENTS.md como fuente de verdad, adaptadores que delegan (no duplican),
 * packageManager pnpm y skills en .agents/skills/ (presencia y formato).
 *
 * Uso: node scripts/agents-check.mjs   (sale 1 si hay errores)
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

function createReporter() {
  const hallazgos = [];
  return {
    hallazgos,
    ok: (mensaje) => hallazgos.push({ nivel: "ok", mensaje }),
    error: (mensaje) => hallazgos.push({ nivel: "error", mensaje }),
  };
}

function checkAgentsMd(root, report) {
  const agentsPath = join(root, "AGENTS.md");
  const agents = existsSync(agentsPath) ? readFileSync(agentsPath, "utf8") : "";
  if (agents.trim().length === 0) {
    report.error("Falta AGENTS.md o está vacío: es la fuente de verdad de instrucciones.");
    return "";
  }
  report.ok("AGENTS.md presente (fuente de verdad).");
  return agents;
}

function checkRootAdapters(root, report) {
  const claudePath = join(root, "CLAUDE.md");
  if (existsSync(claudePath)) {
    const claude = readFileSync(claudePath, "utf8");
    if (claude.includes("@AGENTS.md")) {
      report.ok("CLAUDE.md delega en AGENTS.md (@AGENTS.md).");
    } else {
      report.error(
        "CLAUDE.md existe pero no importa AGENTS.md (@AGENTS.md): Claude Code lo leería en lugar de la fuente de verdad.",
      );
    }
  }

  if (existsSync(join(root, "GEMINI.md"))) {
    report.error(
      "GEMINI.md en la raíz: usa AGENTS.md como fuente de verdad (Antigravity lee ambos).",
    );
  }
}

function readPackageManager(root, report) {
  try {
    return JSON.parse(readFileSync(join(root, "package.json"), "utf8")).packageManager ?? "";
  } catch {
    report.error("No se pudo leer package.json.");
    return "";
  }
}

function reportarGestor(esPnpm, packageManager, report) {
  if (esPnpm) {
    report.ok(`packageManager = ${packageManager}.`);
  } else {
    report.error("package.json debe fijar packageManager con pnpm (p. ej. pnpm@11.7.0).");
  }
}

/** Comandos de otro gestor que AGENTS.md no debería recomendar, en orden fijo. */
function contradiccionesDe(agents) {
  return [
    /\bnpm run\b/.test(agents) ? "`npm run`" : null,
    /\bnpx\b/.test(agents) ? "`npx`" : null,
    /\bnunca pnpm\b/.test(agents) ? 'la frase "nunca pnpm"' : null,
  ].filter(Boolean);
}

function checkAgentsCoherente(agents, report) {
  const contradicciones = contradiccionesDe(agents);
  if (contradicciones.length > 0) {
    report.error(
      `AGENTS.md contradice packageManager (pnpm): usa pnpm/pnpm exec en lugar de ${contradicciones.join(", ")}.`,
    );
  } else {
    report.ok("AGENTS.md es coherente con el gestor pnpm.");
  }
}

function checkPackageManager(root, agents, report) {
  const packageManager = readPackageManager(root, report);
  const esPnpm = packageManager.startsWith("pnpm@");
  reportarGestor(esPnpm, packageManager, report);
  if (!esPnpm || !agents) return;
  checkAgentsCoherente(agents, report);
}

const FRONTMATTER_RE = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function checkSkillFrontmatter(skillPath, nombre, report) {
  const contenido = readFileSync(skillPath, "utf8");
  const frontmatter = FRONTMATTER_RE.exec(contenido)?.[1] ?? "";
  const tieneNombre = /^name:[ \t]*\S+/m.test(frontmatter);
  const tieneDescripcion = /^description:[ \t]*\S+/m.test(frontmatter);
  if (tieneNombre && tieneDescripcion) {
    report.ok(`Skill ${nombre}: frontmatter válido.`);
  } else {
    report.error(`Skill ${nombre}: frontmatter sin name/description válidos.`);
  }
}

function checkSkills(root, report) {
  const skillsDir = join(root, ".agents", "skills");
  if (!existsSync(skillsDir)) {
    report.error("Falta .agents/skills/: son las skills compartidas del harness multiagente.");
    return;
  }
  for (const entrada of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entrada.isDirectory()) continue;
    const skillPath = join(skillsDir, entrada.name, "SKILL.md");
    if (!existsSync(skillPath)) {
      report.error(`Skill ${entrada.name}: falta SKILL.md.`);
      continue;
    }
    checkSkillFrontmatter(skillPath, entrada.name, report);
  }
}

export function checkAgentsConfig(root = process.cwd()) {
  const report = createReporter();
  const agents = checkAgentsMd(root, report);
  checkRootAdapters(root, report);
  checkPackageManager(root, agents, report);
  checkSkills(root, report);
  return report.hallazgos;
}

const esEjecucionDirecta =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (esEjecucionDirecta) {
  const hallazgos = checkAgentsConfig();
  for (const { nivel, mensaje } of hallazgos) {
    console.log(`${nivel === "ok" ? "✓" : "✗"} ${mensaje}`);
  }
  const errores = hallazgos.filter((hallazgo) => hallazgo.nivel === "error").length;
  if (errores > 0) {
    console.error(`\n${errores} problema(s) de configuración multiagente.`);
    process.exit(1);
  }
  console.log("\nConfiguración multiagente consistente.");
}
