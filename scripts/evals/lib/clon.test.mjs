import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  capturarDiff,
  correrComandos,
  ejecutarAceptacion,
  prepararClonConReanudacion,
  resolverRaiz,
  validarRunFlags,
  versionDelCli,
} from "./clon.mjs";

let dir;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-evals-clon-"));
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

const escribir = (relativo, contenido) => {
  const destino = path.join(dir, relativo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, contenido);
};

describe("resolverRaiz", () => {
  it("exige .git y package.json", () => {
    expect(() => resolverRaiz(dir)).toThrow(/falta \.git/);
    fs.mkdirSync(path.join(dir, ".git"));
    expect(() => resolverRaiz(dir)).toThrow(/falta package\.json/);
    escribir("package.json", "{}");
    expect(resolverRaiz(dir)).toBe(path.resolve(dir));
  });
});

describe("validarRunFlags", () => {
  it("exige --run entero ≥ 1", () => {
    expect(() => validarRunFlags({ run: 0 })).toThrow(/--run/);
    expect(() => validarRunFlags({ run: 1.5 })).toThrow(/--run/);
    expect(() => validarRunFlags({ run: 1 })).not.toThrow();
  });
});

describe("correrComandos (procesos reales con node)", () => {
  it("clasifica pass, exit distinto de cero y timeout", async () => {
    escribir("ok.mjs", 'process.stdout.write("listo");');
    escribir("falla.mjs", 'process.stderr.write("roto"); process.exit(2);');
    escribir("lento.mjs", "setTimeout(() => {}, 20000);");

    const [ok, falla] = await correrComandos({
      comandos: ["node ok.mjs", "node falla.mjs"],
      cwd: dir,
      env: process.env,
      timeoutMs: 10000,
    });
    expect(ok).toMatchObject({ resultado: "pass", exit_code: 0, motivo: "exit", detalle: "listo" });
    expect(falla).toMatchObject({
      resultado: "fail",
      exit_code: 2,
      motivo: "exit",
      detalle: "roto",
    });

    const [lento] = await correrComandos({
      comandos: ["node lento.mjs"],
      cwd: dir,
      env: process.env,
      timeoutMs: 300,
    });
    expect(lento).toMatchObject({ resultado: "fail", motivo: "timeout" });
    expect(lento.detalle).toMatch(/^timeout tras/);
  }, 20000);

  it("rechaza ejecutables fuera de la lista permitida antes de lanzar", async () => {
    await expect(
      correrComandos({ comandos: ["bash -c x"], cwd: dir, env: process.env, timeoutMs: 1000 }),
    ).rejects.toThrow(/no permitido/);
  });
});

describe("ejecutarAceptacion", () => {
  const tarea = (comandos) => ({
    aceptacion: { archivos: ["acept/check.mjs"], comandos, timeout_min: 1 },
  });

  it("inyecta los archivos y aprueba si todos los comandos terminan en 0", async () => {
    const tareaDir = path.join(dir, "tarea");
    const clon = path.join(dir, "clon");
    fs.mkdirSync(clon);
    escribir("tarea/acept/check.mjs", 'process.stdout.write("ok");');

    const resultado = await ejecutarAceptacion({
      tarea: tarea(["node acept/check.mjs"]),
      tareaDir,
      clon,
      entorno: process.env,
    });

    expect(fs.existsSync(path.join(clon, "acept/check.mjs"))).toBe(true);
    expect(resultado.pass).toBe(true);
    expect(resultado.detalle).toMatch(/terminaron en 0/);
    expect(resultado.comandos[0]).toMatchObject({ comando: "node acept/check.mjs", exit_code: 0 });
  });

  it("reprueba y nombra los comandos fallidos", async () => {
    const tareaDir = path.join(dir, "tarea");
    const clon = path.join(dir, "clon");
    fs.mkdirSync(clon);
    escribir("tarea/acept/check.mjs", "process.exit(1);");

    const resultado = await ejecutarAceptacion({
      tarea: tarea(["node acept/check.mjs"]),
      tareaDir,
      clon,
      entorno: process.env,
    });

    expect(resultado.pass).toBe(false);
    expect(resultado.detalle).toBe("fallaron 1/1: node acept/check.mjs");
  });
});

describe("capturarDiff (repo git temporal)", () => {
  it("cuenta archivos e inserciones/eliminaciones del cambio sin commitear", async () => {
    const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    git("init", "-q");
    git("config", "user.email", "evals@example.com");
    git("config", "user.name", "evals");
    escribir("a.txt", "uno\ndos\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    escribir("a.txt", "uno\ntres\ncuatro\n");
    escribir("b.txt", "nuevo\n");

    const diff = await capturarDiff(dir, process.env);

    expect(diff).toMatchObject({ archivos: 2, inserciones: 3, eliminaciones: 1 });
    expect(diff.parche).toMatch(/\+cuatro/);
  }, 20000);
});

describe("versionDelCli", () => {
  it("devuelve la primera línea de --version o null si el CLI no existe", async () => {
    fs.mkdirSync(path.join(os.tmpdir(), "pegm-evals"), { recursive: true });
    expect(await versionDelCli("node", process.env)).toMatch(/^v\d+/);
    expect(await versionDelCli("cli-inexistente-pegm", process.env)).toBeNull();
  }, 20000);
});

describe("prepararClonConReanudacion", () => {
  it("no pisa un clon existente salvo en reanudación", async () => {
    escribir("clon/archivo.txt", "evidencia");
    const clon = path.join(dir, "clon");
    const base = { raiz: dir, clon, tarea: { base_commit: "x" }, entorno: process.env };

    await expect(prepararClonConReanudacion({ ...base, flags: {} })).rejects.toThrow(
      /el clon ya existe/,
    );
    await expect(
      prepararClonConReanudacion({ ...base, flags: { resume: "sesion-1" } }),
    ).resolves.toBeUndefined();
  });
});
