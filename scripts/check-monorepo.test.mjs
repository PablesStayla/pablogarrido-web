import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * check-monorepo.mjs calcula su raíz desde su propia ubicación y se ejecuta al
 * importarlo, así que se prueba como CLI: una copia del script dentro de un
 * repo mínimo en una carpeta temporal.
 */
// Cada caso lanza un proceso de Node; bajo carga el límite por defecto de 5 s es justo.
vi.setConfig({ testTimeout: 30_000 });

const SCRIPT = fileURLToPath(new URL("./check-monorepo.mjs", import.meta.url));
const temporales = [];

afterEach(() => {
  while (temporales.length > 0) fs.rmSync(temporales.pop(), { recursive: true, force: true });
});

const ARCHIVOS_OBLIGATORIOS = [
  "apps/web/src/app/(site)/page.tsx",
  "apps/web/src/app/api/analytics/route.ts",
  "apps/admin/src/app/admin/(auth)/login/page.tsx",
  "apps/admin/src/app/admin/(panel)/layout.tsx",
  "apps/admin/src/proxy.ts",
  "src/lib/actions/contact.ts",
  "src/lib/actions/messages.ts",
];

function escribir(raiz, relativo, contenido = "x") {
  const destino = path.join(raiz, relativo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, contenido);
}

/** Repo mínimo y coherente; `public/` y `apps/web/public/` espejados. */
function crearRepo() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "pegm-monorepo-"));
  temporales.push(raiz);
  fs.mkdirSync(path.join(raiz, "scripts"));
  fs.copyFileSync(SCRIPT, path.join(raiz, "scripts", "check-monorepo.mjs"));
  for (const archivo of ARCHIVOS_OBLIGATORIOS) escribir(raiz, archivo);
  escribir(raiz, "public/a.txt", "hola");
  escribir(raiz, "apps/web/public/a.txt", "hola");
  return raiz;
}

function ejecutar(raiz) {
  const resultado = spawnSync(
    process.execPath,
    [path.join(raiz, "scripts", "check-monorepo.mjs")],
    {
      encoding: "utf8",
    },
  );
  return { codigo: resultado.status, salida: resultado.stdout, error: resultado.stderr };
}

describe("check-monorepo (CLI sobre un repo de prueba)", () => {
  it("un repo coherente termina en 0 y lo informa", () => {
    const { codigo, salida } = ejecutar(crearRepo());
    expect(codigo).toBe(0);
    expect(salida).toContain("[split] web y admin aislados; activos públicos web sincronizados.");
  });

  it("falla si falta un archivo obligatorio", () => {
    const raiz = crearRepo();
    fs.rmSync(path.join(raiz, "apps/admin/src/proxy.ts"));
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toContain("[split] falta apps/admin/src/proxy.ts");
  });

  it("falla si existe una ruta que debía estar aislada", () => {
    const raiz = crearRepo();
    fs.mkdirSync(path.join(raiz, "src/app"), { recursive: true });
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toContain("[split] ruta no aislada: src/app");
  });

  it("el panel solo admite las rutas de cron autorizadas bajo api/", () => {
    const raiz = crearRepo();
    escribir(raiz, "apps/admin/src/app/api/cron/purge-analytics/route.ts");
    expect(ejecutar(raiz).codigo).toBe(0);
    escribir(raiz, "apps/admin/src/app/api/otra/route.ts");
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toContain(
      "[split] apps/admin/src/app/api contiene ruta no autorizada: apps/admin/src/app/api/otra/route.ts",
    );
  });

  it("falla si un archivo de public/ no está en apps/web/public/", () => {
    const raiz = crearRepo();
    escribir(raiz, "public/logo.png");
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toMatch(/\[split\] falta apps[\\/]web[\\/]public[\\/]logo\.png/);
  });

  it("falla si el contenido difiere entre public/ y apps/web/public/", () => {
    const raiz = crearRepo();
    escribir(raiz, "apps/web/public/a.txt", "distinto");
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toMatch(
      /\[split\] archivos desincronizados: public[\\/]a\.txt, apps[\\/]web[\\/]public[\\/]a\.txt/,
    );
  });

  it("compara subdirectorios; falla si falta uno y acepta uno idéntico", () => {
    const raiz = crearRepo();
    escribir(raiz, "public/assets/b.txt", "b");
    const sinEspejo = ejecutar(raiz);
    expect(sinEspejo.codigo).not.toBe(0);
    expect(sinEspejo.error).toMatch(
      /\[split\] no hay directorio apps[\\/]web[\\/]public[\\/]assets/,
    );
    escribir(raiz, "apps/web/public/assets/b.txt", "b");
    expect(ejecutar(raiz).codigo).toBe(0);
  });

  it("los archivos extra de apps/web/public/ no cuentan como desincronización", () => {
    const raiz = crearRepo();
    escribir(raiz, "apps/web/public/solo-web.txt");
    expect(ejecutar(raiz).codigo).toBe(0);
  });

  it("falla si la acción pública incluye funciones privadas", () => {
    const raiz = crearRepo();
    escribir(raiz, "src/lib/actions/contact.ts", "export const x = requireAdminSession;");
    const { codigo, error } = ejecutar(raiz);
    expect(codigo).not.toBe(0);
    expect(error).toContain("[split] acción pública incluye funciones privadas");
  });
});

describe("check-monorepo (importado en proceso)", () => {
  it("verifica el repositorio real y lo informa", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      await import("./check-monorepo.mjs");
      expect(log).toHaveBeenCalledWith(
        "[split] web y admin aislados; activos públicos web sincronizados.",
      );
    } finally {
      vi.restoreAllMocks();
    }
  });
});
