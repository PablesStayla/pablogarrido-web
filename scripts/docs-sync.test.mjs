import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { replaceBlock, syncFile } from "./docs-sync.mjs";

let dirs = [];
const makeDoc = (text) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "docs-sync-"));
  dirs.push(dir);
  const filePath = path.join(dir, "DOC.md");
  writeFileSync(filePath, text, "utf8");
  return filePath;
};
afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  dirs = [];
});

const DOC = [
  "# Doc",
  "",
  "<!-- BEGIN:docs-sync:commands -->",
  "viejo",
  "<!-- END:docs-sync:commands -->",
  "",
  "prosa intacta",
  "",
].join("\n");

describe("replaceBlock", () => {
  it("reemplaza solo el contenido entre marcadores", () => {
    const out = replaceBlock(DOC, "commands", "nuevo");
    expect(out).toBe(
      [
        "# Doc",
        "",
        "<!-- BEGIN:docs-sync:commands -->",
        "nuevo",
        "<!-- END:docs-sync:commands -->",
        "",
        "prosa intacta",
        "",
      ].join("\n"),
    );
  });

  it("lanza si el bloque no existe", () => {
    expect(() => replaceBlock(DOC, "env", "x")).toThrow(/env/);
  });

  it("lanza si el bloque está duplicado", () => {
    const dup = `${DOC}\n<!-- BEGIN:docs-sync:commands -->\nx\n<!-- END:docs-sync:commands -->\n`;
    expect(() => replaceBlock(dup, "commands", "y")).toThrow(/duplicado/i);
  });

  it("lanza si los marcadores están invertidos", () => {
    const inverted = [
      "# Doc",
      "",
      "<!-- END:docs-sync:commands -->",
      "contenido",
      "<!-- BEGIN:docs-sync:commands -->",
      "",
      "prosa intacta",
      "",
    ].join("\n");
    expect(() => replaceBlock(inverted, "commands", "x")).toThrow(/invertidos/i);
  });

  it("preserva el CRLF del documento en todo el bloque reemplazado", () => {
    const crlf = [
      "# Doc",
      "",
      "<!-- BEGIN:docs-sync:commands -->",
      "viejo",
      "<!-- END:docs-sync:commands -->",
      "",
      "prosa intacta",
      "",
    ].join("\r\n");
    const out = replaceBlock(crlf, "commands", "linea 1\nlinea 2");
    expect(out).toBe(
      [
        "# Doc",
        "",
        "<!-- BEGIN:docs-sync:commands -->",
        "linea 1",
        "linea 2",
        "<!-- END:docs-sync:commands -->",
        "",
        "prosa intacta",
        "",
      ].join("\r\n"),
    );
    const begin = "<!-- BEGIN:docs-sync:commands -->";
    const end = "<!-- END:docs-sync:commands -->";
    const region = out.slice(out.indexOf(begin), out.indexOf(end) + end.length);
    expect(region.replace(/\r\n/g, "")).not.toContain("\n");
  });
});

describe("syncFile", () => {
  it("es idempotente y no escribe en modo check", () => {
    const filePath = makeDoc(DOC);
    const blocks = [{ name: "commands", content: "nuevo" }];
    const first = syncFile({ filePath, blocks, write: true });
    expect(first.changed).toBe(true);
    const afterWrite = readFileSync(filePath, "utf8");
    expect(afterWrite).toContain("nuevo");
    const second = syncFile({ filePath, blocks, write: true });
    expect(second.changed).toBe(false);
    const check = syncFile({
      filePath,
      blocks: [{ name: "commands", content: "otra cosa" }],
      write: false,
    });
    expect(check.changed).toBe(true);
    expect(readFileSync(filePath, "utf8")).toBe(afterWrite);
  });

  it("reporta problemas sin lanzar", () => {
    const filePath = makeDoc("# Doc sin bloques\n");
    const result = syncFile({
      filePath,
      blocks: [{ name: "commands", content: "x" }],
      write: false,
    });
    expect(result.problems.length).toBe(1);
    expect(result.problems[0]).toMatch(/commands/);
  });
});

import { mkdirSync } from "node:fs";
import pathAlias from "node:path";
import {
  beginMarker,
  checkEnvCoverage as checkEnvCoverageFn,
  checkPaths,
  checkPnpmRefs,
  checkStructure,
  ENV_INTERNAL,
  endMarker,
  main,
  readSources,
  renderCommands,
  renderEnv,
  renderStack,
  runCheck,
  runSync,
  SCRIPT_DOCS,
  STACK,
} from "./docs-sync.mjs";

const makeRepo = () => {
  const root = mkdtempSync(pathAlias.join(os.tmpdir(), "docs-repo-"));
  dirs.push(root);
  const write = (rel, text) => {
    const file = pathAlias.join(root, rel);
    mkdirSync(pathAlias.dirname(file), { recursive: true });
    writeFileSync(file, text, "utf8");
  };
  write(
    "package.json",
    JSON.stringify({
      scripts: { dev: "next dev", test: "vitest run", "docs:sync": "x", "docs:check": "y" },
      dependencies: { next: "^16.3.8" },
      devDependencies: { vitest: "^5.0.3" },
    }),
  );
  write(".env.example", 'AUTH_SECRET="s"\nDATABASE_URL=""\n');
  write(
    "src/db/index.ts",
    "const a = process.env.AUTH_SECRET; const b = process.env.CI; const c = process.env.ComSpec;",
  );
  write("apps/web/src/app/(site)/page.tsx", "export default function P() { return null; }");
  write("apps/web/src/app/(site)/cv/page.tsx", "export default function C() { return null; }");
  write("apps/web/src/app/llms.txt/route.ts", "export const GET = () => new Response('x');");
  return root;
};

describe("readSources", () => {
  it("lee scripts, env y rutas reales (grupos y route.ts)", () => {
    const root = makeRepo();
    const s = readSources(root);
    expect(s.scriptNames).toContain("dev");
    expect(s.envDeclared).toEqual(["AUTH_SECRET", "DATABASE_URL"]);
    expect(s.envUsage).toContain("AUTH_SECRET");
    expect(s.envUsage).toContain("ComSpec");
    expect(s.envUsage).not.toContain("C");
    expect(s.routes.map((r) => r.path)).toEqual(["/", "/cv", "/llms.txt"]);
    expect(s.routes.map((r) => r.kind)).toEqual(["Página", "Página", "API"]);
  });
});

describe("renderCommands", () => {
  it("genera filas para todos los scripts y falla si falta descripción", () => {
    const ok = renderCommands({
      scripts: Object.fromEntries(Object.keys(SCRIPT_DOCS).map((name) => [name, "x"])),
    });
    expect(ok.problems).toEqual([]);
    expect(ok.content).toContain("| `pnpm dev` |");
    const bad = renderCommands({ scripts: { "script-nuevo": "x" } });
    expect(bad.problems[0]).toMatch(/SCRIPT_DOCS.*script-nuevo/);
  });
});

describe("renderEnv", () => {
  it("genera tabla y falla si falta ENV_DOCS", () => {
    const ok = renderEnv(["AUTH_SECRET"]);
    expect(ok.problems).toEqual([]);
    expect(ok.content).toContain("| `AUTH_SECRET` |");
    const bad = renderEnv(["NUEVA_VAR"]);
    expect(bad.problems[0]).toMatch(/ENV_DOCS.*NUEVA_VAR/);
  });
});

describe("checkEnvCoverage", () => {
  it("detecta huérfanos en ambas direcciones", async () => {
    const { checkEnvCoverage } = await import("./docs-sync.mjs");
    const problems = checkEnvCoverage(["AUTH_SECRET", "VIEJA"], ["AUTH_SECRET", "NUEVA", "CI"]);
    expect(problems).toEqual([
      'env: "NUEVA" se usa en el código pero no está en .env.example (o en ENV_INTERNAL)',
      'env: "VIEJA" está en .env.example pero no se usa en el código',
    ]);
  });
});

describe("renderStack", () => {
  it("renderiza versiones sin ^ y falla si falta el paquete", () => {
    const all = Object.fromEntries(STACK.filter((e) => e.pkg).map((e) => [e.pkg, "^1.0.0"]));
    const { content, problems } = renderStack({ dependencies: { ...all, next: "^16.3.8" } });
    expect(problems).toEqual([]);
    expect(content).toContain("| 16.3.8 |");
    expect(content).toContain("scrypt");
    const missing = renderStack({ dependencies: {}, devDependencies: {} });
    expect(missing.problems.length).toBeGreaterThan(0);
  });
});

describe("ENV_INTERNAL", () => {
  it("cubre las variables internas detectadas en el repo real", () => {
    for (const v of ["CI", "NODE_ENV", "VERCEL", "PLAYWRIGHT_CHROMIUM_EXECUTABLE", "ComSpec"]) {
      expect(ENV_INTERNAL.has(v)).toBe(true);
    }
  });
});

describe("checkPnpmRefs", () => {
  it("acepta scripts existentes y subcomandos pnpm; rechaza citas muertas", () => {
    const text = "Usa `pnpm test` y `pnpm add -g @turso/cli`; no `pnpm foo:inexistente`.";
    const problems = checkPnpmRefs(text, ["test"]);
    expect(problems).toEqual(['pnpm: "foo:inexistente" no existe como script en package.json']);
  });
});

describe("checkPaths", () => {
  it("rechaza rutas inexistentes y acepta existentes", () => {
    const root = makeRepo();
    const problems = checkPaths("Mira `src/db/index.ts` y `src/no-existe.ts`.", root);
    expect(problems).toEqual(['ruta: "src/no-existe.ts" no existe en disco']);
  });
});

describe("checkStructure", () => {
  it("exige que cada directorio de src/ aparezca en el árbol", () => {
    const problems = checkStructure(
      "## 📁 Estructura\n```\n├── src/\n│   ├── app/\n│   └── lib/\n```\n",
      ["app", "lib", "nueva"],
    );
    expect(problems).toEqual(['estructura: falta "src/nueva/" en el árbol del README']);
  });
});

describe("caracterización previa al refactor de complejidad", () => {
  const writeIn = (root, rel, text) => {
    const file = pathAlias.join(root, rel);
    mkdirSync(pathAlias.dirname(file), { recursive: true });
    writeFileSync(file, text, "utf8");
  };

  it("replaceBlock con contenido vacío deja solo el salto de línea", () => {
    const out = replaceBlock(DOC, "commands", "");
    expect(out).toContain(`${beginMarker("commands")}\n${endMarker("commands")}`);
  });

  // Se arma sin escribir el patrón literal: docs-sync escanea scripts/ (este archivo incluido).
  const usoEnv = (nombre) => ["process", "env", nombre].join(".");

  it("readSources: ocultos, carpetas omitidas, extensiones y configs de la raíz", () => {
    const root = makeRepo();
    writeIn(root, "src/.oculto/x.ts", usoEnv("OCULTA_DIR"));
    writeIn(root, "src/.oculto.ts", usoEnv("OCULTO_ARCHIVO"));
    writeIn(root, "src/node_modules/x.ts", usoEnv("EN_NODE_MODULES"));
    writeIn(root, "src/docs/x.ts", usoEnv("EN_DOCS"));
    writeIn(root, "src/notas.md", usoEnv("EN_MARKDOWN"));
    writeIn(root, "src/lib/a.mts", usoEnv("EN_MTS"));
    writeIn(root, "scripts/s.mjs", usoEnv("EN_SCRIPT"));
    writeIn(root, "tests/t.ts", usoEnv("EN_TEST"));
    writeIn(root, "next.config.ts", usoEnv("EN_NEXT_CONFIG"));
    writeIn(root, "vite.config.ts", usoEnv("NO_LISTADO"));
    writeIn(root, "apps/admin/src/app/admin/(panel)/page.tsx", "x");
    writeIn(root, "apps/admin/src/app/api/cron/x/route.ts", "x");
    writeIn(root, "apps/web/src/app/(site)/cv/route.ts", "x");
    writeIn(root, "apps/web/src/app/layout.tsx", "x");
    const s = readSources(root);
    for (const nombre of ["EN_MTS", "EN_SCRIPT", "EN_TEST", "EN_NEXT_CONFIG"]) {
      expect(s.envUsage).toContain(nombre);
    }
    for (const nombre of [
      "OCULTA_DIR",
      "OCULTO_ARCHIVO",
      "EN_NODE_MODULES",
      "EN_DOCS",
      "EN_MARKDOWN",
      "NO_LISTADO",
    ]) {
      expect(s.envUsage).not.toContain(nombre);
    }
    expect(s.envUsage).toEqual([...s.envUsage].sort());
    expect(s.routes).toEqual([
      { path: "/", kind: "Página" },
      { path: "/admin", kind: "Página" },
      { path: "/api/cron/x", kind: "API" },
      { path: "/cv", kind: "API" },
      { path: "/cv", kind: "Página" },
      { path: "/llms.txt", kind: "API" },
    ]);
    // srcDirs se lee directo (sin walkFiles): incluye carpetas ocultas y omitidas.
    expect(s.srcDirs).toEqual([".oculto", "db", "docs", "lib", "node_modules"]);
  });

  it("readSources: repo sin src, sin apps y sin scripts en package.json", () => {
    const root = mkdtempSync(pathAlias.join(os.tmpdir(), "docs-min-"));
    dirs.push(root);
    writeIn(root, "package.json", "{}");
    writeIn(root, ".env.example", "# comentario\nlower=1\nA_1=x\n");
    const s = readSources(root);
    expect(s).toMatchObject({
      scriptNames: [],
      envDeclared: ["A_1"],
      envUsage: [],
      routes: [],
      srcDirs: [],
    });
  });

  it("renderCommands y renderStack toleran package.json sin scripts ni dependencias", () => {
    const commands = renderCommands({});
    expect(commands.content).toBe("| Comando | Descripción |\n|---|---|");
    expect(commands.problems).toHaveLength(Object.keys(SCRIPT_DOCS).length);
    const stack = renderStack({});
    const sinPaquete = STACK.filter((entry) => entry.pkg !== null);
    expect(stack.problems).toHaveLength(sinPaquete.length);
    expect(stack.content.split("\n")).toHaveLength(2 + STACK.length - sinPaquete.length);
  });

  it("renderStack quita ^, ~ y comparadores de la versión", () => {
    const deps = Object.fromEntries(
      STACK.filter((e) => e.pkg).map((e, i) => [e.pkg, [`^1.${i}`, `~2.${i}`, `>=3.${i}`][i % 3]]),
    );
    const { content, problems } = renderStack({ devDependencies: deps });
    expect(problems).toEqual([]);
    expect(content).not.toMatch(/\| [\^~>=]/);
  });

  it("checkEnvCoverage ignora ENV_INTERNAL y reporta en orden de uso y de declaración", () => {
    const [interna] = [...ENV_INTERNAL];
    expect(checkEnvCoverageFn(["B", "A"], [interna, "Z", "A"])).toEqual([
      'env: "Z" se usa en el código pero no está en .env.example (o en ENV_INTERNAL)',
      'env: "B" está en .env.example pero no se usa en el código',
    ]);
  });

  it("checkPaths ignora tokens con espacios o fuera de las raíces y quita :línea y barra final", () => {
    const root = makeRepo();
    expect(
      checkPaths(
        "`src/db rotos` `apps/no/existe.ts` `src/db/index.ts:12-20` `src/db/` `src/falta.ts`",
        root,
      ),
    ).toEqual(['ruta: "src/falta.ts" no existe en disco']);
  });

  it("checkStructure sin árbol en el README exige todos los directorios", () => {
    expect(checkStructure("sin árbol", ["db", "lib"])).toEqual([
      'estructura: falta "src/db/" en el árbol del README',
      'estructura: falta "src/lib/" en el árbol del README',
    ]);
  });

  describe("runSync, runCheck y main sobre un repo de prueba", () => {
    const docsCon = (bloques) =>
      bloques.map((b) => `${beginMarker(b)}\nviejo\n${endMarker(b)}`).join("\n\n");
    const repoConDocs = () => {
      const root = makeRepo();
      writeIn(root, "AGENTS.md", docsCon(["commands", "env", "stack"]));
      writeIn(
        root,
        "README.md",
        `${docsCon(["commands", "routes", "stack"])}\n\n## 📁 Estructura\n\`\`\`\nsrc/\n  db/\n\`\`\`\n`,
      );
      writeIn(root, "DEPLOY.md", docsCon(["env"]));
      return root;
    };

    it("runSync en modo check no escribe y lista los cambiados en orden fijo", () => {
      const root = repoConDocs();
      const antes = readFileSync(pathAlias.join(root, "AGENTS.md"), "utf8");
      const { changed, problems } = runSync({ root, write: false });
      expect(changed).toEqual(["AGENTS.md", "README.md", "DEPLOY.md"]);
      expect(problems.length).toBeGreaterThan(0);
      expect(readFileSync(pathAlias.join(root, "AGENTS.md"), "utf8")).toBe(antes);
    });

    it("runSync escribe, es idempotente y reporta archivos faltantes", () => {
      const root = repoConDocs();
      expect(runSync({ root, write: true }).changed).toHaveLength(3);
      expect(runSync({ root, write: true }).changed).toEqual([]);
      rmSync(pathAlias.join(root, "DEPLOY.md"));
      const { problems } = runSync({ root, write: false });
      expect(problems.some((p) => p.includes("DEPLOY.md: no se pudo leer"))).toBe(true);
    });

    it("runCheck combina desfase, citas pnpm, rutas y estructura", () => {
      const root = repoConDocs();
      writeIn(
        root,
        ".env.example",
        'AUTH_SECRET="s"\nDATABASE_URL=""\n# `pnpm fantasma` `src/no.ts`\n',
      );
      const problems = runCheck({ root });
      expect(problems).toEqual(
        expect.arrayContaining([
          'AGENTS.md: bloque(s) desactualizados — ejecuta "pnpm docs:sync"',
          'pnpm: "fantasma" no existe como script en package.json',
          'ruta: "src/no.ts" no existe en disco',
        ]),
      );
    });

    it("main: uso inválido → 2; sync y check informan y devuelven 0 o 1", () => {
      const root = repoConDocs();
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(process, "cwd").mockReturnValue(root);
      try {
        expect(main([])).toBe(2);
        expect(main(["otro"])).toBe(2);
        expect(error).toHaveBeenCalledWith("uso: node scripts/docs-sync.mjs <sync|check>");

        expect(main(["check"])).toBe(1);
        expect(error.mock.calls.flat().join("\n")).toContain("bloque(s) desactualizados");

        error.mockClear();
        expect(main(["sync"])).toBe(1);
        expect(log).toHaveBeenLastCalledWith(
          "docs-sync: actualizado AGENTS.md, README.md, DEPLOY.md",
        );
        expect(error.mock.calls.flat().join("\n")).toContain("SCRIPT_DOCS");
        expect(main(["sync"])).toBe(1);
        expect(log).toHaveBeenLastCalledWith("docs-sync: sin cambios");
      } finally {
        vi.restoreAllMocks();
      }
    });

    it("main check sin problemas imprime «documentación en orden» y devuelve 0", () => {
      const root = mkdtempSync(pathAlias.join(os.tmpdir(), "docs-ok-"));
      dirs.push(root);
      const scripts = Object.fromEntries(Object.keys(SCRIPT_DOCS).map((n) => [n, "x"]));
      const deps = Object.fromEntries(STACK.filter((e) => e.pkg).map((e) => [e.pkg, "1.0.0"]));
      writeIn(root, "package.json", JSON.stringify({ scripts, devDependencies: deps }));
      writeIn(root, ".env.example", "");
      writeIn(root, "AGENTS.md", docsCon(["commands", "env", "stack"]));
      writeIn(root, "README.md", `${docsCon(["commands", "routes", "stack"])}\n`);
      writeIn(root, "DEPLOY.md", docsCon(["env"]));
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(process, "cwd").mockReturnValue(root);
      try {
        expect(main(["sync"])).toBe(0);
        expect(main(["check"])).toBe(0);
        expect(log).toHaveBeenLastCalledWith("docs-sync: documentación en orden");
      } finally {
        vi.restoreAllMocks();
      }
    });
  });
});
