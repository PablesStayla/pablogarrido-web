import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeSource, checkProject, main, QUALITY_LIMITS } from "./check-complexity.mjs";

const roots = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function fixture(source) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-complexity-"));
  roots.push(root);
  fs.mkdirSync(path.join(root, "src"));
  fs.writeFileSync(path.join(root, "src", "example.ts"), source);
  return root;
}

function score(source) {
  return analyzeSource(source, "example.ts").functions.map((fn) => fn.complexity);
}

describe("complejidad ciclomática", () => {
  it("fija los umbrales acordados", () => {
    expect(QUALITY_LIMITS).toEqual({
      complexity: 5,
      functionLines: 50,
      fileLines: 400,
      nesting: 3,
      parameters: 4,
    });
  });

  it("una función lineal tiene complejidad 1", () => {
    expect(score("function linear() { return 42; } ")).toEqual([1]);
  });

  it("cuenta if, bucles, catch, ternarios y cortocircuitos", () => {
    const source =
      "function f(a) { if (a) return 1; for (;;) break; while (a) break; do { break; } while (a); try {} catch (e) {} return a ? a && 1 : a || 2; }";
    expect(score(source)).toEqual([9]);
  });

  it("cuenta for-in, for-of y casos no default del switch", () => {
    expect(
      score(
        "function f(a) { for (const x in a) {} for (const x of a) {} switch(a) { case 1: break; case 2: break; default: break; } } ",
      ),
    ).toEqual([5]);
  });

  it("cuenta valores predeterminados, cadenas opcionales y asignaciones lógicas", () => {
    expect(score("const f = (a = 1) => { a ??= 2; return a?.b?.() ?? 0; }; ")).toEqual([6]);
  });

  it("mide funciones anidadas por separado", () => {
    expect(score("function outer(a) { const inner = () => a ? 1 : 2; return inner(); } ")).toEqual([
      1, 2,
    ]);
  });

  it("analiza métodos, tipos y JSX sin contar texto como decisiones", () => {
    expect(
      score(
        "type T = string | number; class C { method(a: T) { return a ? <p>if || catch</p> : null; } } ",
      ),
    ).toEqual([2]);
  });

  it("permite exactamente 5 y rechaza 6", () => {
    const allowed = fixture("function f(a) { if (a) {} if (a) {} if (a) {} if (a) {} }");
    const denied = fixture("function f(a) { if (a) {} if (a) {} if (a) {} if (a) {} if (a) {} }");
    expect(checkProject(allowed, ["src"]).errors).toEqual([]);
    expect(checkProject(denied, ["src"]).errors).toHaveLength(1);
  });

  it("no convierte los avisos estructurales en errores", () => {
    const source = `function f(a, b, c, d, e) {\n${"  work();\n".repeat(51)}}`;
    const report = analyzeSource(source, "src/long.ts");
    expect(report.errors).toEqual([]);
    expect(report.warnings.map((warning) => warning.metric)).toEqual([
      "functionLines",
      "parameters",
    ]);
  });

  it("excluye blancos y comentarios al medir tamaño", () => {
    const report = analyzeSource(
      `// comentario\n\nfunction f() {\n${"// comentario\n\n".repeat(60)}return 1;\n}`,
      "src/comments.ts",
    );
    expect(report.functions[0].lines).toBe(3);
    expect(report.warnings).toEqual([]);
  });

  it("avisa al superar 400 líneas efectivas por archivo", () => {
    const report = analyzeSource("work();\n".repeat(401), "src/large.ts");
    expect(report.warnings.map((warning) => warning.metric)).toEqual(["fileLines"]);
  });

  it("avisa al anidar más de tres niveles", () => {
    const source = "function f(a) { if (a) { if (a) { if (a) { if (a) {} } } } }";
    expect(analyzeSource(source, "src/nested.ts").warnings[0].metric).toBe("nesting");
  });

  it("no considera una cadena else-if como anidamiento creciente", () => {
    const source =
      "function f(a) { if (a === 1) {} else if (a === 2) {} else if (a === 3) {} else if (a === 4) {} }";
    expect(analyzeSource(source, "src/flat.ts").functions[0].nesting).toBe(1);
  });

  it("rechaza sintaxis inválida en vez de omitir el archivo", () => {
    expect(checkProject(fixture("function {"), ["src"]).errors[0].metric).toBe("syntax");
  });

  it("no cuenta pruebas ni declaraciones sin ejecución", () => {
    const root = fixture("declare function f(a: string): void;");
    fs.writeFileSync(path.join(root, "src", "ignored.test.ts"), "function {");
    fs.writeFileSync(path.join(root, "src", "ignored.d.ts"), "invalid");
    expect(checkProject(root, ["src"]).files).toBe(1);
  });

  it("la CLI falla sin rutas y señala violaciones con líneas", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = fixture("function f(a) { if (a) {} if (a) {} if (a) {} if (a) {} if (a) {} }");
    expect(main([path.join(root, "src")])).toBe(1);
    expect(error.mock.calls.flat().join(" ")).toContain("example.ts:1");
    expect(main([path.join(root, "missing")])).toBe(2);
  });
});
