import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

/**
 * ingest-assistant.ts se ejecuta al importarlo y termina con process.exit, así
 * que se prueba como CLI (tsx). Ningún caso toca datos: fallan antes de escribir
 * (variables ausentes, host inexistente, tabla ausente, proveedor inalcanzable).
 */
// Arrancar tsx tarda varios segundos, más aún si otro proceso carga la máquina (p. ej. el
// type-check del hook pre-push): el límite por defecto de 5 s daba falsos fallos.
vi.setConfig({ testTimeout: 60_000 });

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "scripts", "ingest-assistant.ts");
const TSX_CLI = createRequire(import.meta.url).resolve("tsx/cli");
const TEST_DB = process.env.TEST_DATABASE_URL;

function ejecutar(env, args = []) {
  const entorno = { ...process.env, ...env };
  for (const clave of ["DATABASE_URL", "LLM_API_KEY", "DATABASE_SSL_CA"]) {
    if (env[clave] === undefined) delete entorno[clave];
  }
  const resultado = spawnSync(process.execPath, [TSX_CLI, SCRIPT, ...args], {
    cwd: RAIZ,
    env: entorno,
    encoding: "utf8",
    timeout: 60_000,
  });
  return { codigo: resultado.status, salida: resultado.stdout, error: resultado.stderr };
}

/** Misma URL con otra base de datos del mismo servidor local. */
function conBase(url, nombre) {
  const parsed = new URL(url);
  parsed.pathname = `/${nombre}`;
  return parsed.toString();
}

describe("ingest-assistant (CLI)", () => {
  it("sin DATABASE_URL termina en 2 y lo informa", () => {
    const { codigo, error } = ejecutar({ LLM_API_KEY: "k" });
    expect(codigo).toBe(2);
    expect(error).toContain("[ingest] falta DATABASE_URL. Define la variable y reintenta.");
  });

  it("sin LLM_API_KEY termina en 2 y lo informa", () => {
    const { codigo, error } = ejecutar({ DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/x" });
    expect(codigo).toBe(2);
    expect(error).toContain("[ingest] falta LLM_API_KEY. Define la variable y reintenta.");
  });

  it("un host remoto inexistente falla al leer la tabla, con el aviso de migración", () => {
    const { codigo, error } = ejecutar({
      DATABASE_URL: "postgresql://u:p@host-que-no-existe.invalid:5432/x",
      LLM_API_KEY: "k",
    });
    expect(codigo).toBe(1);
    expect(error).toContain("[ingest] no se puede leer assistant_chunks:");
    expect(error).toContain("aplica primero la migración 0002");
  });

  describe.skipIf(!TEST_DB)("contra el PostgreSQL local de pruebas", () => {
    it("una base sin la tabla assistant_chunks termina en 1 con el aviso de migración", () => {
      const { codigo, error } = ejecutar({
        DATABASE_URL: conBase(TEST_DB, "postgres"),
        LLM_API_KEY: "k",
      });
      expect(codigo).toBe(1);
      expect(error).toContain("[ingest] no se puede leer assistant_chunks:");
      expect(error).toContain("pnpm exec drizzle-kit migrate");
    });

    it("con el proveedor de embeddings inalcanzable falla sin tocar la tabla", async () => {
      const { Pool } = await import("pg");
      const pool = new Pool({ connectionString: TEST_DB, max: 1 });
      await pool.query("CREATE TABLE IF NOT EXISTS assistant_chunks (id serial primary key)");
      try {
        for (const args of [[], ["--static"]]) {
          const { codigo, salida, error } = ejecutar(
            {
              DATABASE_URL: TEST_DB,
              LLM_API_KEY: "k",
              LLM_BASE_URL: "http://127.0.0.1:9",
            },
            args,
          );
          expect(codigo, args.join(" ")).toBe(1);
          expect(error).toContain("[ingest] falló:");
          expect(salida).not.toContain("[ingest] listo");
        }
      } finally {
        await pool.end();
      }
    });
  });
});
