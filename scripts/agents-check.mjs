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

function checkPackageManager(root, agents, report) {
  const packageManager = readPackageManager(root, report);
  if (packageManager.startsWith("pnpm@")) {
    report.ok(`packageManager = ${packageManager}.`);
  } else {
    report.error("package.json debe fijar packageManager con pnpm (p. ej. pnpm@11.7.0).");
  }

  if (!packageManager.startsWith("pnpm@") || !agents) return;
  const contradicciones = [
    /\bnpm run\b/.test(agents) ? "`npm run`" : null,
    /\bnpx\b/.test(agents) ? "`npx`" : null,
    /\bnunca pnpm\b/.test(agents) ? 'la frase "nunca pnpm"' : null,
  ].filter(Boolean);
  if (contradicciones.length > 0) {
    report.error(
      `AGENTS.md contradice packageManager (pnpm): usa pnpm/pnpm exec en lugar de ${contradicciones.join(", ")}.`,
    );
  } else {
    report.ok("AGENTS.md es coherente con el gestor pnpm.");
  }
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
  if (/\bnpx\b/.test(contenido)) {
    report.error(`Skill ${nombre}: usa npx; el repositorio estandariza pnpm (usa pnpm dlx/exec).`);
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

function checkQoderNative(root, report) {
  const qoderDir = join(root, ".qoder");
  if (!existsSync(qoderDir)) return;
  const required = [
    [".qoder/rules", ["00-project-core.md", "10-frontend-nextjs.md", "20-backend-data.md", "30-ai-data-gis.md", "40-quality-security.md"]],
    [".qoder/agents", ["orchestrator.md", "software-architect.md", "frontend-engineer.md", "backend-data-engineer.md", "ai-engineer.md", "data-science-gis-engineer.md", "security-reviewer.md", "qa-evaluation-engineer.md"]],
    [".qoder/commands", ["feature.md", "review.md", "security-audit.md", "release-check.md"]],
  ];
  for (const [directory, files] of required) {
    for (const file of files) {
      if (existsSync(join(root, directory, file))) report.ok("Qoder: " + directory + "/" + file + " presente.");
      else report.error("Qoder: falta " + directory + "/" + file + ".");
    }
  }

  const nativeSkills = join(qoderDir, "skills");
  const portableSkills = join(root, ".agents", "skills");
  if (!existsSync(nativeSkills) || !existsSync(portableSkills)) {
    report.error("Qoder: faltan .qoder/skills/ o .agents/skills/; ambas copias deben mantenerse.");
    return;
  }

  for (const entry of readdirSync(portableSkills, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const portableSkill = join(portableSkills, entry.name, "SKILL.md");
    const nativeSkill = join(nativeSkills, entry.name, "SKILL.md");
    if (!existsSync(portableSkill)) {
      report.error("Skill " + entry.name + ": falta SKILL.md portable.");
      continue;
    }
    if (!existsSync(nativeSkill)) {
      report.error("Qoder Skill " + entry.name + ": falta copia .qoder/skills.");
      continue;
    }

    const nativeContent = readFileSync(nativeSkill, "utf8");
    const frontmatter = FRONTMATTER_RE.exec(nativeContent)?.[1] ?? "";
    if (/^name:[ \t]*\S+/m.test(frontmatter) && /^description:[ \t]*\S+/m.test(frontmatter)) {
      report.ok("Qoder Skill " + entry.name + ": frontmatter válido.");
    } else {
      report.error("Qoder Skill " + entry.name + ": frontmatter inválido.");
      continue;
    }

    const portableContent = readFileSync(portableSkill, "utf8");
    const tick = String.fromCharCode(96);
    const attribution =
      "\n\n> Qoder project-native copy. Canonical portable source: " +
      tick + ".agents/skills/" + entry.name + "/SKILL.md" + tick +
      ". Keep both copies synchronized when changing this Skill.\n";
    const synchronized =
      nativeContent.endsWith(attribution) &&
      nativeContent.slice(0, -attribution.length) === portableContent;
    if (synchronized) {
      report.ok("Qoder Skill " + entry.name + ": copia sincronizada con .agents/skills/.");
    } else {
      report.error(
        "Qoder Skill " + entry.name + ": copia nativa divergente de .agents/skills/" +
          entry.name + "/SKILL.md; sincronízala antes de integrar.",
      );
    }
  }
}

export function checkAgentsConfig(root = process.cwd()) {
  const report = createReporter();
  const agents = checkAgentsMd(root, report);
  checkRootAdapters(root, report);
  checkPackageManager(root, agents, report);
  checkSkills(root, report);
  checkQoderNative(root, report);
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
