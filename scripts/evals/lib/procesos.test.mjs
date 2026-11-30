import { describe, expect, it } from "vitest";
import { causaDeFallo, PASO_OK } from "./flags.mjs";
import { acotarCaptura, runChild } from "./procesos.mjs";

const node = (codigo, opciones = {}) =>
  runChild({ comando: process.execPath, args: ["-e", codigo], ...opciones });

describe("runChild (procesos reales)", () => {
  it("captura stdout, stderr y código de salida", async () => {
    const corrida = await node('process.stdout.write("hola"); process.stderr.write("aviso")');
    expect(corrida).toMatchObject({ exitCode: 0, timedOut: false, error: null });
    expect(corrida.stdout).toBe("hola");
    expect(corrida.stderr).toBe("aviso");
    expect(corrida.duracionMs).toBeGreaterThanOrEqual(0);
  });

  it("entrega la entrada por stdin", async () => {
    const corrida = await node(
      'let t = ""; process.stdin.on("data", (d) => (t += d)); process.stdin.on("end", () => process.stdout.write(t.toUpperCase()));',
      { entrada: "prompt" },
    );
    expect(corrida.stdout).toBe("PROMPT");
  });

  it("reporta códigos de salida distintos de cero", async () => {
    expect((await node("process.exit(3)")).exitCode).toBe(3);
  });

  it("corta por tiempo y marca timedOut", async () => {
    const corrida = await node("setTimeout(() => {}, 20000)", { timeoutMs: 300 });
    expect(corrida.timedOut).toBe(true);
  }, 15000);

  it("devuelve el error si el ejecutable no existe", async () => {
    const corrida = await runChild({ comando: "comando-que-no-existe-pegm" });
    expect(corrida.error).toMatch(/ENOENT/);
    expect(corrida.exitCode).toBeNull();
  });
});

describe("acotarCaptura", () => {
  it("concatena mientras cabe y recorta desde el inicio al exceder", () => {
    expect(acotarCaptura("ab", "cd")).toBe("abcd");
    const largo = "x".repeat(256 * 1024);
    const resultado = acotarCaptura(largo, "FIN");
    expect(resultado).toHaveLength(256 * 1024);
    expect(resultado.endsWith("FIN")).toBe(true);
  });
});

describe("causaDeFallo y PASO_OK", () => {
  it("prioriza error, luego timeout, luego código de salida", () => {
    expect(causaDeFallo({ error: "EINVAL", timedOut: true, exitCode: 1 })).toBe("EINVAL");
    expect(causaDeFallo({ timedOut: true, exitCode: null })).toBe("timeout");
    expect(causaDeFallo({ exitCode: 2 })).toBe("exit 2");
    expect(causaDeFallo({ exitCode: 0 })).toBeNull();
  });

  it("PASO_OK lanza con la causa y la cola de stderr", () => {
    expect(() => PASO_OK("install", { exitCode: 0 })).not.toThrow();
    expect(() => PASO_OK("install", { exitCode: 1, stderr: "sin red", stdout: "" })).toThrow(
      /install falló \(exit 1\): sin red/,
    );
  });
});
