import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scanContent, scanWorkspace, shouldScanFile } from "./check-secrets.mjs";

const tempDirs = [];

function createTempWorkspace() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pegm-secrets-"));
  tempDirs.push(dir);
  return dir;
}

// Un hook de git exporta GIT_DIR (ruta absoluta en un worktree enlazado): heredado aquí,
// `git ls-files` consultaría el repositorio real en lugar del espacio de trabajo temporal.
beforeEach(() => {
  for (const nombre of Object.keys(process.env)) {
    if (nombre.startsWith("GIT_")) vi.stubEnv(nombre, undefined);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("check-secrets", () => {
  it("detecta secretos reales y omite archivos permitidos", () => {
    const fakeKey = `AIza${"0".repeat(35)}`;
    expect(scanContent("src/app.ts", `const k = "${fakeKey}";`)).toEqual([
      "src/app.ts:1 — Google API key (AIza)",
    ]);
    expect(shouldScanFile("docs/guia.md")).toBe(false);
    expect(shouldScanFile(".env.example")).toBe(false);
    expect(shouldScanFile("src/config.ts")).toBe(true);
  });

  it("funciona mediante fallback del sistema de archivos cuando no existe .git", () => {
    const dir = createTempWorkspace();
    writeFileSync(path.join(dir, "clean.ts"), "export const ok = true;\n");
    writeFileSync(path.join(dir, ".env.local"), `SECRET=AIza${"9".repeat(35)}\n`);

    const clean = scanWorkspace(dir);
    expect(clean.source).toBe("filesystem");
    expect(clean.findings).toEqual([]);

    writeFileSync(path.join(dir, "leak.ts"), `export const key = "AKIA${"A".repeat(16)}";\n`);
    const leaked = scanWorkspace(dir);
    expect(leaked.findings).toEqual(["leak.ts:1 — AWS access key id (AKIA)"]);
  });
});
