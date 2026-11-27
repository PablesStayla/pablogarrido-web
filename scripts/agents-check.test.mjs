import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkAgentsConfig } from "./agents-check.mjs";

let root;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "agents-check-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function escribir(relativa, contenido) {
  const ruta = join(root, relativa);
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, contenido, "utf8");
}

function errores() {
  return checkAgentsConfig(root)
    .filter((hallazgo) => hallazgo.nivel === "error")
    .map((hallazgo) => hallazgo.mensaje);
}

const PKG_VALIDO = JSON.stringify({ packageManager: "pnpm@11.7.0" });
const SKILL_VALIDA = "---\nname: ejemplo\ndescription: Skill de ejemplo.\n---\n\n# Ejemplo\n";

describe("checkAgentsConfig", () => {
  it("acepta una configuración sana", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    expect(errores()).toEqual([]);
  });

  it("falla si falta AGENTS.md", () => {
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    expect(errores().join("\n")).toMatch(/AGENTS\.md/);
  });

  it("falla si falta el directorio de skills", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    expect(errores().join("\n")).toMatch(/\.agents\/skills/);
  });

  it("falla si CLAUDE.md no importa AGENTS.md", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    escribir("CLAUDE.md", "# Solo Claude\n");
    expect(errores().join("\n")).toMatch(/@AGENTS\.md/);
  });

  it("acepta CLAUDE.md que delega en AGENTS.md", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    escribir("CLAUDE.md", "@AGENTS.md\n");
    expect(errores()).toEqual([]);
  });

  it("prohíbe GEMINI.md en la raíz", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir("GEMINI.md", "# Gemini\n");
    expect(errores().join("\n")).toMatch(/GEMINI\.md/);
  });

  it("exige packageManager con pnpm", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", "{}");
    expect(errores().join("\n")).toMatch(/pnpm/);
  });

  it("falla si AGENTS.md usa comandos npm con packageManager pnpm", () => {
    escribir("AGENTS.md", "# Guía\n\nnpm run dev\n");
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    expect(errores().join("\n")).toMatch(/contradice packageManager/);
  });

  it("acepta menciones inocuas de npm (p. ej. la negación de política)", () => {
    escribir(
      "AGENTS.md",
      "# Guía\n\n- **pnpm** — nunca npm/yarn (gestor fijado en `packageManager`).\n",
    );
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/ejemplo/SKILL.md", SKILL_VALIDA);
    expect(errores()).toEqual([]);
  });

  it("valida el frontmatter de las skills", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(".agents/skills/rota/SKILL.md", "# Sin frontmatter\n");
    expect(errores().join("\n")).toMatch(/frontmatter/);
  });

  it("no acepta un name vacío seguido de otra clave", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(
      ".agents/skills/trampa/SKILL.md",
      "---\nname:\ndescription: parece válida\n---\n\n# Trampa\n",
    );
    expect(errores().join("\n")).toMatch(/frontmatter/);
  });

  it("acepta frontmatter que cierra al final del archivo", () => {
    escribir("AGENTS.md", "# Guía\n");
    escribir("package.json", PKG_VALIDO);
    escribir(
      ".agents/skills/corta/SKILL.md",
      "---\nname: corta\ndescription: Sin salto final.\n---",
    );
    expect(errores()).toEqual([]);
  });
});

describe("caracterización previa al refactor de complejidad", () => {
  const mensajes = () => checkAgentsConfig(root).map((hallazgo) => hallazgo.mensaje);
  const AGENTS_OK = "# Guía\n";
  const SIN_PNPM = "package.json debe fijar packageManager con pnpm (p. ej. pnpm@11.7.0).";

  it("package.json ausente o inválido informa que no se pudo leer y exige pnpm", () => {
    escribir("AGENTS.md", AGENTS_OK);
    expect(errores()).toEqual(expect.arrayContaining(["No se pudo leer package.json.", SIN_PNPM]));
    escribir("package.json", "{no es json");
    expect(errores()).toEqual(expect.arrayContaining(["No se pudo leer package.json.", SIN_PNPM]));
  });

  it("otro gestor, pnpm sin versión o sin campo no cuentan como pnpm", () => {
    escribir("AGENTS.md", AGENTS_OK);
    for (const packageManager of ["yarn@4.0.0", "pnpm", "npm@10"]) {
      escribir("package.json", JSON.stringify({ packageManager }));
      expect(errores(), packageManager).toContain(SIN_PNPM);
    }
    escribir("package.json", JSON.stringify({ name: "x" }));
    expect(errores()).toContain(SIN_PNPM);
  });

  it("informa el gestor fijado cuando es pnpm", () => {
    escribir("AGENTS.md", AGENTS_OK);
    escribir("package.json", PKG_VALIDO);
    expect(mensajes()).toContain("packageManager = pnpm@11.7.0.");
    expect(errores()).not.toContain(SIN_PNPM);
  });

  it("detecta cada contradicción por separado", () => {
    escribir("package.json", PKG_VALIDO);
    const contradice = (texto) =>
      `AGENTS.md contradice packageManager (pnpm): usa pnpm/pnpm exec en lugar de ${texto}.`;
    escribir("AGENTS.md", "# Guía\n\nnpm run dev\n");
    expect(errores()).toContain(contradice("`npm run`"));
    escribir("AGENTS.md", "# Guía\n\nnpx tsx script.ts\n");
    expect(errores()).toContain(contradice("`npx`"));
    escribir("AGENTS.md", "# Guía\n\nnunca pnpm en este repo\n");
    expect(errores()).toContain(contradice('la frase "nunca pnpm"'));
  });

  it("lista todas las contradicciones juntas y en orden fijo", () => {
    escribir("package.json", PKG_VALIDO);
    escribir("AGENTS.md", "# Guía\n\nnunca pnpm\nnpx x\nnpm run y\n");
    expect(errores()).toContain(
      'AGENTS.md contradice packageManager (pnpm): usa pnpm/pnpm exec en lugar de `npm run`, `npx`, la frase "nunca pnpm".',
    );
  });

  it("con pnpm y un AGENTS.md coherente lo informa", () => {
    escribir("AGENTS.md", "# Guía\n\nUsa pnpm exec.\n");
    escribir("package.json", PKG_VALIDO);
    expect(mensajes()).toContain("AGENTS.md es coherente con el gestor pnpm.");
  });

  it("sin AGENTS.md o sin pnpm no se evalúan contradicciones", () => {
    escribir("package.json", PKG_VALIDO);
    const sinAgents = mensajes().join("\n");
    expect(sinAgents).not.toMatch(/contradice|coherente/);

    escribir("AGENTS.md", "# Guía\n\nnpm run dev\n");
    escribir("package.json", JSON.stringify({ packageManager: "yarn@4.0.0" }));
    const sinPnpm = mensajes().join("\n");
    expect(sinPnpm).not.toMatch(/contradice|coherente/);
  });
});
