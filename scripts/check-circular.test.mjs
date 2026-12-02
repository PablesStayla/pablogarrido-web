import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findCircularDependencies, isDirectRun, main } from "./check-circular.mjs";

const tempDirs = [];

function createFixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-circular-"));
  tempDirs.push(root);
  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(root, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, "utf8");
  }
  return root;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
  vi.restoreAllMocks();
});

describe("check-circular", () => {
  it("reporta 0 ciclos en un grafo acíclico con imports relativos y alias @/", () => {
    const root = createFixture({
      "src/a.ts": 'import { b } from "@/b";\nexport const a = b + 1;\n',
      "src/b.ts": 'import { c } from "./sub";\nexport const b = c + 1;\n',
      "src/sub/index.ts": "export const c = 1;\n",
    });

    const result = findCircularDependencies(root, ["src"]);
    expect(result.fileCount).toBe(3);
    expect(result.cycles).toEqual([]);
  });

  it("detecta un ciclo directo mediante alias @/ (caso que madge omitía)", () => {
    const root = createFixture({
      "src/a.ts": 'import { b } from "@/b";\nexport const a = b;\n',
      "src/b.ts": 'import { a } from "@/a";\nexport const b = a;\n',
    });

    const result = findCircularDependencies(root, ["src"]);
    expect(result.cycles).toEqual([["src/a.ts", "src/b.ts"]]);
  });

  it("detecta ciclos en re-exports y componentes TSX", () => {
    const root = createFixture({
      "src/comp.tsx": 'export { helper } from "./helper";\nexport const C = () => <div />;\n',
      "src/helper.ts": 'export * from "@/comp";\nexport const helper = 1;\n',
    });

    const result = findCircularDependencies(root, ["src"]);
    expect(result.cycles).toEqual([["src/comp.tsx", "src/helper.ts"]]);
  });

  it("ignora importaciones solo de tipos (import type / export type)", () => {
    const root = createFixture({
      "src/a.ts": 'import type { B } from "@/b";\nexport type A = { b?: B };\n',
      "src/b.ts": 'import type { A } from "./a";\nexport type B = { a?: A };\n',
    });

    const result = findCircularDependencies(root, ["src"]);
    expect(result.cycles).toEqual([]);
  });

  it("main devuelve 0 sin ciclos y 1 cuando existen ciclos", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const clean = createFixture({ "src/a.ts": "export const a = 1;\n" });
    expect(main(["src"], clean)).toBe(0);
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("0 dependencias circulares"));

    const cyclic = createFixture({
      "src/a.ts": 'import "./b";\n',
      "src/b.ts": 'import "./a";\n',
    });
    expect(main(["src"], cyclic)).toBe(1);
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining("src/a.ts -> src/b.ts -> src/a.ts"),
    );
  });

  it("ignora node_modules, archivos no fuente, paquetes externos e imports sin resolver", () => {
    const root = createFixture({
      "src/a.ts": [
        'import React from "react";',
        'import "@/no-existe";',
        'import "./tampoco";',
        'import { x } from "./datos.json";',
        "export const a = 1;",
        "export { a as alias };",
        "",
      ].join("\n"),
      "src/estilos.css": "body {}\n",
      "src/node_modules/pkg/index.ts": 'import "../../a";\n',
    });

    const result = findCircularDependencies(root, ["src", "no-existe-dir"]);
    expect(result.fileCount).toBe(1);
    expect(result.cycles).toEqual([]);
  });

  it("resuelve rutas relativas con extensión explícita y archivos index", () => {
    const root = createFixture({
      "src/a.ts": 'import "./b.ts";\nimport "./carpeta";\n',
      "src/b.ts": 'import "./a.ts";\n',
      "src/carpeta/index.tsx": "export const c = <i />;\n",
    });

    const result = findCircularDependencies(root, ["src"]);
    expect(result.fileCount).toBe(3);
    expect(result.cycles).toEqual([["src/a.ts", "src/b.ts"]]);
  });

  it("main usa los directorios por defecto cuando no recibe argumentos", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const root = createFixture({ "apps/web/src/a.ts": "export const a = 1;\n" });
    expect(main([], root)).toBe(0);
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("1 archivos"));
  });

  it("isDirectRun distingue ejecución directa de importación", () => {
    const archivo = path.join(os.tmpdir(), "script.mjs");
    const url = pathToFileURL(archivo).href;
    expect(isDirectRun(archivo, url)).toBe(true);
    expect(isDirectRun(archivo, "file:///otro.mjs")).toBe(false);
    expect(isDirectRun(undefined, url)).toBe(false);
  });
});
