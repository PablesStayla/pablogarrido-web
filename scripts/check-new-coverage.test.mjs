import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { evaluateCoverage, isInstrumented, parseArgs, parseDiff } from "./check-new-coverage.mjs";

// Lanza git + node en cada caso CLI; en pre-push compite con type-check y 100+ workers.
vi.setConfig({ testTimeout: 30_000 });

const CLI = fileURLToPath(new URL("./check-new-coverage.mjs", import.meta.url));
const ROOT = path.resolve("/coverage-fixture");
const temporary = [];
const FILE = "src/example.ts";

function loc(start, end) {
  return { start: { line: start, column: 0 }, end: { line: end, column: 30 } };
}

function entry(file, statements, branches) {
  const result = { path: file, statementMap: {}, s: {}, branchMap: {}, b: {} };
  statements.forEach(([start, end, hits], index) => {
    result.statementMap[index] = loc(start, end);
    result.s[index] = hits;
  });
  branches.forEach(({ range, locations, hits }, index) => {
    result.branchMap[index] = { type: "if", loc: range, locations };
    result.b[index] = hits;
  });
  return result;
}

function changes(file, lines) {
  return new Map([[file, new Set(lines)]]);
}

function constants(count) {
  return Array.from({ length: count }, (_, index) => `export const x${index} = ${index};`).join(
    "\n",
  );
}

function evaluate(diff, coverage, sources) {
  return evaluateCoverage({ changes: diff, coverage, sources: new Map(sources), root: ROOT });
}

function checkStatements(hits) {
  const rows = hits.map((hit, index) => [index + 1, index + 1, hit]);
  const lines = rows.map(([line]) => line);
  return evaluate(changes(FILE, lines), { [FILE]: entry(FILE, rows, []) }, [
    [FILE, constants(hits.length)],
  ]);
}

function newPatch(file, source) {
  const lines = source.split("\n");
  return [
    `diff --git a/${file} b/${file}`,
    "new file mode 100644",
    "--- /dev/null",
    `+++ b/${file}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map((line) => `+${line}`),
  ].join("\n");
}

function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-new-coverage-"));
  temporary.push(root);
  return root;
}

function write(root, file, content) {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

/**
 * Entorno sin variables GIT_*. Un hook de git (p. ej. el pre-push de lefthook)
 * exporta GIT_DIR con la ruta absoluta del repositorio cuando se ejecuta desde un
 * worktree enlazado: heredado aquí, `git init`/`commit-tree`/`update-ref` de los
 * repositorios de prueba escribían en el repositorio real (commits «fixture» en
 * la rama y core.bare en la configuración compartida).
 */
function entornoSinGit() {
  return Object.fromEntries(
    Object.entries(process.env).filter(([nombre]) => !nombre.startsWith("GIT_")),
  );
}

function git(root, args) {
  return execFileSync("git", ["-c", "core.autocrlf=false", "-c", "core.eol=lf", ...args], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...entornoSinGit(),
      GIT_AUTHOR_NAME: "Cobertura",
      GIT_AUTHOR_EMAIL: "coverage@example.invalid",
      GIT_COMMITTER_NAME: "Cobertura",
      GIT_COMMITTER_EMAIL: "coverage@example.invalid",
    },
  }).trim();
}

function snapshot(root, parents) {
  git(root, ["add", "--", "src"]);
  const tree = git(root, ["write-tree"]);
  const commit = git(root, ["commit-tree", tree, ...parents, "-m", "fixture"]);
  git(root, ["update-ref", "HEAD", commit]);
  return commit;
}

function repository() {
  const root = tempRoot();
  git(root, ["init", "--quiet"]);
  write(root, FILE, "export const existing = 1;\n");
  const base = snapshot(root, []);
  return { root, base };
}

function cli(root, args) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: root,
    encoding: "utf8",
    env: entornoSinGit(),
    timeout: 30000,
  });
}

afterEach(() => {
  for (const root of temporary.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("isInstrumented", () => {
  it("mide src/ salvo componentes, los .ts de apps/*/src y los scripts", () => {
    expect(isInstrumented("src/lib/auth.ts")).toBe(true);
    expect(isInstrumented("src/components/contact-form.tsx")).toBe(false);
    expect(isInstrumented("apps/admin/src/proxy.ts")).toBe(true);
    expect(isInstrumented("apps/web/src/app/api/health/route.ts")).toBe(true);
    expect(isInstrumented("apps/admin/src/app/admin/(panel)/ajustes/page.tsx")).toBe(false);
    expect(isInstrumented("apps/admin/src/types.d.ts")).toBe(false);
    expect(isInstrumented("scripts/docs-sync.mjs")).toBe(true);
    expect(isInstrumented("README.md")).toBe(false);
  });
});

describe("parseDiff", () => {
  it("devuelve vacío sin cambios y excluye eliminaciones", () => {
    expect(parseDiff("")).toEqual(new Map());
    expect(
      parseDiff(
        "diff --git a/src/old.ts b/src/old.ts\n--- a/src/old.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-old",
      ),
    ).toEqual(new Map());
  });

  it("registra únicamente líneas añadidas, con hunks de una línea y múltiples hunks", () => {
    const patch = [
      "diff --git a/src/a.ts b/src/a.ts",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "@@ -2 +2 @@",
      "-old",
      "+new",
      "@@ -5,0 +6,2 @@",
      "+one",
      "+two",
      "\\ No newline at end of file",
    ].join("\n");
    expect(parseDiff(patch)).toEqual(changes("src/a.ts", [2, 6, 7]));
  });

  it("respeta contexto y contenido que parece un encabezado", () => {
    const patch =
      "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,3 @@\n context\n-old\n+++ text\n+next";
    expect(parseDiff(patch)).toEqual(changes("src/a.ts", [2, 3]));
  });

  it("trata un renombrado --no-renames como eliminación más archivo nuevo completo", () => {
    const deleted = "--- a/src/old.ts\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-one\n-two\n";
    expect(parseDiff(deleted + newPatch("src/new.ts", "one\ntwo"))).toEqual(
      changes("src/new.ts", [1, 2]),
    );
  });

  it.each([
    "src/new.ts",
    "src/view.tsx",
    "src/module.mts",
    "apps/web/src/app/page.tsx",
    "apps/admin/src/lib/new.js",
    "scripts/check.mjs",
    "scripts/nested/check.mjs",
    "src/con espacios.ts",
    "src/español.ts",
  ])("incluye la fuente nueva %s", (file) => {
    expect(parseDiff(newPatch(file, "const n = 1;"))).toEqual(changes(file, [1]));
  });

  it.each([
    "src/a.test.ts",
    "src/a.spec.tsx",
    "scripts/nested/check.test.mjs",
    "src/__tests__/helper.ts",
    "src/tests/helper.ts",
    "src/types.d.ts",
    "src/types.d.mts",
    "src/generated/schema.ts",
    "src/__generated__/schema.ts",
    "src/schema.generated.ts",
    "apps/web/.next/types.ts",
    "apps/web/src/.next/types.ts",
    "src/node_modules/dependency.ts",
    "src/public/example.ts",
    "public/example.ts",
    "scripts/check.ts",
    "src/style.css",
    "other/example.ts",
    "src/../outside.ts",
  ])("excluye %s", (file) => {
    expect(parseDiff(newPatch(file, "const n = 1;"))).toEqual(new Map());
  });

  it("decodifica rutas Git entre comillas, escapes y octales UTF-8", () => {
    const patch =
      '--- /dev/null\n+++ "b/src/espa\\303\\261ol\\tarchivo.ts"\n@@ -0,0 +1 @@\n+const n = 1;';
    expect(parseDiff(patch)).toEqual(changes("src/español\tarchivo.ts", [1]));
  });
});

describe("evaluateCoverage: líneas", () => {
  it("acepta exactamente 80 % y reporta la línea sin cubrir", () => {
    const result = checkStatements([1, 1, 1, 1, 0]);
    expect(result.ok).toBe(true);
    expect(result.lines).toMatchObject({ covered: 4, total: 5, percent: 80 });
    expect(result.lines.uncovered).toEqual([{ file: FILE, line: 5 }]);
    expect(result.branches.total).toBe(0);
  });

  it("rechaza menos de 80 %", () => {
    expect(checkStatements([1, 1, 1, 0, 0])).toMatchObject({
      ok: false,
      lines: { covered: 3, total: 5, percent: 60 },
    });
  });

  it("deduplica statements de una línea usando el máximo de hits Istanbul", () => {
    const covered = entry(
      FILE,
      [
        [1, 1, 0],
        [1, 1, 3],
      ],
      [],
    );
    expect(evaluate(changes(FILE, [1]), { [FILE]: covered }, [[FILE, constants(1)]])).toMatchObject(
      {
        ok: true,
        lines: { covered: 1, total: 1 },
      },
    );
  });

  it("no mide statements anteriores ni porcentajes globales", () => {
    const covered = entry(
      FILE,
      [
        [1, 1, 100],
        [2, 2, 0],
      ],
      [],
    );
    expect(evaluate(changes(FILE, [2]), { [FILE]: covered }, [[FILE, constants(2)]])).toMatchObject(
      {
        ok: false,
        lines: { covered: 0, total: 1 },
      },
    );
  });

  it("agrega líneas nuevas, no promedia los porcentajes de archivos", () => {
    const other = "src/other.ts";
    const coverage = {
      [FILE]: entry(FILE, [[1, 1, 0]], []),
      [other]: entry(
        other,
        [
          [1, 1, 1],
          [2, 2, 1],
          [3, 3, 1],
          [4, 4, 1],
        ],
        [],
      ),
    };
    const diff = new Map([
      [FILE, new Set([1])],
      [other, new Set([1, 2, 3, 4])],
    ]);
    expect(
      evaluate(diff, coverage, [
        [FILE, constants(1)],
        [other, constants(4)],
      ]),
    ).toMatchObject({
      ok: true,
      lines: { covered: 4, total: 5, percent: 80 },
    });
  });

  it("mide expresiones nuevas dentro de statements multilínea sin contar comentarios", () => {
    const source = "export const value = run(\n  // explicación\n  42,\n);";
    const coverage = { [FILE]: entry(FILE, [[1, 4, 0]], []) };
    expect(evaluate(changes(FILE, [2, 3, 4]), coverage, [[FILE, source]])).toMatchObject({
      ok: false,
      lines: { covered: 0, total: 1, uncovered: [{ file: FILE, line: 3 }] },
    });
    expect(evaluate(changes(FILE, [2]), coverage, [[FILE, source]]).lines.total).toBe(0);
  });

  it("no deja que un statement envolvente cubierto oculte un statement interno descubierto", () => {
    const source = "export const fn = () => {\n  return run(\n    42,\n  );\n};";
    const coverage = {
      [FILE]: entry(
        FILE,
        [
          [1, 5, 1],
          [2, 4, 0],
        ],
        [],
      ),
    };
    expect(evaluate(changes(FILE, [3]), coverage, [[FILE, source]])).toMatchObject({
      ok: false,
      lines: { covered: 0, total: 1 },
    });
  });

  it("normaliza rutas absolutas y separadores de Windows del reporte", () => {
    const absolute = path.join(ROOT, FILE);
    const coverage = { [absolute.replaceAll("/", "\\")]: entry(absolute, [[1, 1, 1]], []) };
    expect(evaluate(changes(FILE, [1]), coverage, [[FILE, constants(1)]]).ok).toBe(true);
  });

  it("acepta un diff vacío sin código ejecutable ni ramas aplicables", () => {
    expect(evaluate(new Map(), {}, [])).toMatchObject({
      ok: true,
      lines: { covered: 0, total: 0 },
      branches: { covered: 0, total: 0 },
    });
  });
});

describe("evaluateCoverage: ramas", () => {
  function branchCheck(hits) {
    const branch = { range: loc(1, 1), locations: hits.map(() => loc(1, 1)), hits };
    return evaluate(changes(FILE, [1]), { [FILE]: entry(FILE, [[1, 1, 1]], [branch]) }, [
      [FILE, "export const result = condition ? 1 : 2;"],
    ]);
  }

  it("acepta exactamente 80 % de ramas", () => {
    expect(branchCheck([1, 1, 1, 1, 0])).toMatchObject({
      ok: true,
      branches: { covered: 4, total: 5, percent: 80 },
    });
  });

  it("falla ramas aunque todas las líneas estén cubiertas", () => {
    const result = branchCheck([1, 0]);
    expect(result.ok).toBe(false);
    expect(result.lines.percent).toBe(100);
    expect(result.branches.uncovered).toEqual([
      { file: FILE, line: 1, endLine: 1, branch: "0", index: 1 },
    ]);
  });

  it("incluye todas las alternativas cuando cambia la condición dentro del loc global", () => {
    const source = "if (\n  condition\n) {\n  run();\n} else {\n  stop();\n}";
    const branch = { range: loc(1, 7), locations: [loc(4, 4), loc(6, 6)], hits: [1, 0] };
    const coverage = {
      [FILE]: entry(
        FILE,
        [
          [1, 7, 1],
          [4, 4, 1],
          [6, 6, 0],
        ],
        [branch],
      ),
    };
    expect(evaluate(changes(FILE, [2]), coverage, [[FILE, source]])).toMatchObject({
      ok: false,
      branches: { covered: 1, total: 2 },
    });
  });

  it("considera locations individuales aunque loc global no toque el cambio", () => {
    const source = "const result = condition\n  ? run()\n  : stop();";
    const branch = { range: loc(1, 1), locations: [loc(2, 2), loc(3, 3)], hits: [0, 1] };
    const coverage = { [FILE]: entry(FILE, [[1, 3, 1]], [branch]) };
    expect(evaluate(changes(FILE, [2]), coverage, [[FILE, source]])).toMatchObject({
      ok: false,
      branches: { covered: 0, total: 1 },
    });
  });

  it("cuenta la rama implícita de un if sin else cuando cambia la condición", () => {
    const source = "if (condition) {\n  run();\n}";
    const branch = {
      range: loc(1, 3),
      locations: [loc(2, 2), { start: {}, end: {} }],
      hits: [1, 0],
    };
    const coverage = {
      [FILE]: entry(
        FILE,
        [
          [1, 3, 1],
          [2, 2, 1],
        ],
        [branch],
      ),
    };
    expect(evaluate(changes(FILE, [1]), coverage, [[FILE, source]])).toMatchObject({
      ok: false,
      branches: { covered: 1, total: 2 },
    });
  });

  it("ignora ramas ajenas a las líneas nuevas", () => {
    const branch = { range: loc(1, 1), locations: [loc(1, 1), loc(1, 1)], hits: [0, 0] };
    const coverage = {
      [FILE]: entry(
        FILE,
        [
          [1, 1, 0],
          [2, 2, 1],
        ],
        [branch],
      ),
    };
    expect(evaluate(changes(FILE, [2]), coverage, [[FILE, constants(2)]])).toMatchObject({
      ok: true,
      branches: { total: 0 },
    });
  });
});

describe("instrumentación y datos inválidos", () => {
  it.each([
    "// Solo comentarios\n/* const falsePositive = 1; */",
    "export interface User { name: string }\nexport type Value = User;",
    'import type { User } from "./user";\nexport type { User };',
    "declare const value: number;\ndeclare function run(): void;",
    '// Barril\nexport { a, b } from "./a";\nexport * from "./b";\nexport type { T } from "./t";',
  ])("acepta una fuente sin ejecución y sin entrada Istanbul: %s", (source) => {
    expect(evaluate(changes(FILE, [1, 2]), {}, [[FILE, source]])).toMatchObject({
      ok: true,
      lines: { total: 0 },
      branches: { total: 0 },
    });
  });

  it.each([
    "export const value = 1;",
    "export function run() { return 1; }",
    "export enum Status { Ready }",
    "export default function Page() { return <main>Hola</main>; }",
    'import "./side-effect";',
  ])("rechaza fuentes ejecutables ausentes, sin excluir UI: %s", (source) => {
    const result = evaluate(changes(FILE, [1]), {}, [[FILE, source]]);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/src\/example\.ts.*instrumentación/);
  });

  it("rechaza un reporte presente pero vacío para una fuente ejecutable", () => {
    const result = evaluate(changes(FILE, [1]), { [FILE]: entry(FILE, [], []) }, [
      [FILE, constants(1)],
    ]);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/instrumentación/);
  });

  it("falla claramente si la fuente no está disponible o tiene sintaxis inválida", () => {
    expect(evaluate(changes(FILE, [1]), {}, []).errors.join("\n")).toMatch(/fuente/);
    expect(
      evaluate(changes(FILE, [1]), {}, [[FILE, "export const = ;"]]).errors.join("\n"),
    ).toMatch(/sintaxis/);
  });

  it.each([null, [], "invalid", 42])("rechaza raíz de reporte corrupta: %s", (coverage) => {
    expect(evaluate(new Map(), coverage, []).ok).toBe(false);
  });

  it.each([
    (report) => {
      delete report.s[0];
    },
    (report) => {
      report.s[0] = -1;
    },
    (report) => {
      report.s[0] = "1";
    },
    (report) => {
      report.s[0] = Number.NaN;
    },
    (report) => {
      delete report.statementMap;
    },
    (report) => {
      report.statementMap[0].end.line = 0;
    },
    (report) => {
      delete report.b[0];
    },
    (report) => {
      report.b[0] = [1];
    },
    (report) => {
      report.b[0] = [1, -1];
    },
    (report) => {
      report.b[0] = [1, "0"];
    },
    (report) => {
      report.branchMap[0].locations = [];
    },
    (report) => {
      report.branchMap[0].loc.start.line = 0;
    },
    (report) => {
      report.branchMap[0].locations[1].end = null;
    },
  ])("rechaza mapas/hits corruptos incluso fuera de las líneas cambiadas", (corrupt) => {
    const branch = { range: loc(1, 1), locations: [loc(1, 1), loc(1, 1)], hits: [1, 0] };
    const report = entry(
      FILE,
      [
        [1, 1, 1],
        [2, 2, 1],
      ],
      [branch],
    );
    corrupt(report);
    const result = evaluate(changes(FILE, [2]), { [FILE]: report }, [[FILE, constants(2)]]);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/src\/example\.ts.*corrupt/);
  });
});

describe("CLI", () => {
  it("exige --base sin fallback y permite --coverage", () => {
    expect(parseArgs(["--base", "HEAD"])).toEqual({
      base: "HEAD",
      coverage: "coverage/coverage-final.json",
    });
    expect(parseArgs(["--coverage", "report.json", "--base", "origin/main"])).toEqual({
      base: "origin/main",
      coverage: "report.json",
    });
  });

  it.each([
    [],
    ["HEAD"],
    ["--base"],
    ["--base", ""],
    ["--base", "--help"],
    ["--base", "HEAD", "--coverage"],
    ["--base", "HEAD", "--unknown", "x"],
    ["--base", "HEAD", "--base", "HEAD"],
  ])("rechaza argumentos inválidos: %j", (args = []) => {
    expect(() => parseArgs(args)).toThrow();
    const result = cli(tempRoot(), args);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/base|argument|opción|valor/);
  });

  it("falla con referencia inexistente y no interpreta opciones ni shell en --base", () => {
    const { root } = repository();
    for (const base of ["does-not-exist", "HEAD; touch injected", "--output=outside"]) {
      const result = cli(root, ["--base", base]);
      expect(result.status).toBe(2);
      expect(result.stderr).toMatch(/base|referencia|valor/);
    }
    expect(fs.existsSync(path.join(root, "injected"))).toBe(false);
  }, 15_000);

  it("falla fuera de Git y con cobertura inexistente o JSON inválido", () => {
    expect(cli(tempRoot(), ["--base", "HEAD"]).status).toBe(2);
    const { root, base } = repository();
    expect(cli(root, ["--base", base]).status).toBe(2);
    write(root, "coverage/coverage-final.json", "not JSON");
    const result = cli(root, ["--base", base]);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/coverage|cobertura|JSON/);
  }, 15_000);

  it("da verde con diff vacío y reporte JSON vacío válido", () => {
    const { root, base } = repository();
    write(root, "custom.json", "{}");
    const result = cli(root, ["--base", base, "--coverage", "custom.json"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/líneas.*0\/0.*ramas.*0\/0/);
  });

  it("incluye archivos nuevos y renombrados, y reporta ruta/línea descubierta", () => {
    const { root, base } = repository();
    const renamed = "src/renamed.ts";
    fs.renameSync(path.join(root, FILE), path.join(root, renamed));
    write(root, "src/new.ts", "export const added = 1;\n");
    snapshot(root, ["-p", base]);
    const coverage = {
      [renamed]: entry(renamed, [[1, 1, 1]], []),
      "src/new.ts": entry("src/new.ts", [[1, 1, 0]], []),
    };
    write(root, "coverage/coverage-final.json", JSON.stringify(coverage));
    const result = cli(root, ["--base", base]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/src\/new\.ts:1/);
    expect(result.stdout).toMatch(/líneas.*1\/2/);
  });

  it("compara con merge-base, no con el extremo divergente de la referencia", () => {
    const { root, base } = repository();
    write(root, "src/base-only.ts", "export const baseOnly = 1;\n");
    const other = snapshot(root, ["-p", base]);
    git(root, ["update-ref", "HEAD", base]);
    git(root, ["read-tree", "--reset", "-u", base]);
    write(root, FILE, "export const existing = 2;\n");
    snapshot(root, ["-p", base]);
    write(
      root,
      "coverage/coverage-final.json",
      JSON.stringify({ [FILE]: entry(FILE, [[1, 1, 1]], []) }),
    );
    const result = cli(root, ["--base", other]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/líneas.*1\/1/);
  });
});
