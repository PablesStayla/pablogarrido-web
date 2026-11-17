import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { nextInvoker, repoRoot, resolveNextEntry } from "./next-bin.mjs";

const webDir = path.join(repoRoot, "apps", "web");
const adminDir = path.join(repoRoot, "apps", "admin");

const temporales = [];

afterAll(() => {
  while (temporales.length > 0) {
    fs.rmSync(temporales.pop(), { recursive: true, force: true });
  }
});

describe("resolveNextEntry", () => {
  it("resuelve el módulo JS real de next para apps/web y apps/admin", () => {
    for (const appDir of [webDir, adminDir]) {
      const entrada = resolveNextEntry(appDir, repoRoot);
      expect(entrada, `sin entrada de next para ${appDir}`).toBeTruthy();
      expect(entrada.split(path.sep).join("/")).toMatch(/next\/dist\/bin\/next$/);
      expect(fs.existsSync(entrada)).toBe(true);
    }
  });

  it("regresión: nunca devuelve el shim de shell node_modules/.bin/next", () => {
    // Ejecutar ese shim con `node` revienta con `SyntaxError: missing ) after
    // argument list` (rompió dev/build/start en main el 2026-11-16).
    const entrada = resolveNextEntry(webDir, repoRoot);
    expect(entrada).not.toMatch(/[\\/]\.bin[\\/]next$/);
    const primeraLinea = fs.readFileSync(entrada, "utf8").split(/\r?\n/)[0];
    expect(primeraLinea.startsWith("#!/bin/sh")).toBe(false);
  });

  it("devuelve null cuando next no está instalado (ni en la app ni en la raíz)", () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-next-bin-"));
    temporales.push(raiz);
    const appDir = path.join(raiz, "apps", "web");
    fs.mkdirSync(appDir, { recursive: true });
    expect(resolveNextEntry(appDir, raiz)).toBeNull();
    expect(nextInvoker(appDir, raiz)).toBeNull();
  });
});

describe("nextInvoker", () => {
  it("lanza next con el intérprete en ejecución", () => {
    const invocador = nextInvoker(webDir, repoRoot);
    expect(invocador).toBeTruthy();
    expect(invocador.command).toBe(process.execPath);
    expect(invocador.args).toHaveLength(1);
    expect(fs.existsSync(invocador.args[0])).toBe(true);
  });

  it("el invocador resuelto ejecuta next de verdad (`--version`)", () => {
    const invocador = nextInvoker(webDir, repoRoot);
    const salida = spawnSync(invocador.command, [...invocador.args, "--version"], {
      cwd: webDir,
      encoding: "utf8",
      timeout: 120000,
      windowsHide: true,
    });
    expect(salida.status, salida.stderr).toBe(0);
    expect(salida.stdout.trim()).toMatch(/Next\.js/i);
  });
});
