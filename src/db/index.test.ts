import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type GetDb = typeof import("./index")["getDb"];
type SeedCredentialsErrorClass = typeof import("@/lib/seed-credentials").SeedCredentialsError;

let getDb: GetDb;
let SeedCredentialsError: SeedCredentialsErrorClass;
let migrateMock: ReturnType<typeof vi.fn>;
let seedMock: ReturnType<typeof vi.fn>;

/**
 * `src/db/index.ts` guarda el singleton `dbPromise` en el estado del módulo y
 * encadena libSQL + migrador + semilla: cada prueba registra dobles con
 * `vi.doMock` y reimporta el módulo en fresco (`vi.resetModules`) para partir
 * siempre sin inicialización previa y sin tocar disco ni red.
 */
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  migrateMock = vi.fn();
  seedMock = vi.fn(async () => {});
  vi.doMock("@libsql/client", () => ({
    createClient: vi.fn(() => ({ execute: vi.fn(async () => ({ rows: [] })) })),
  }));
  vi.doMock("drizzle-orm/libsql", () => ({ drizzle: vi.fn(() => ({})) }));
  vi.doMock("drizzle-orm/libsql/migrator", () => ({ migrate: migrateMock }));
  vi.doMock("./seed", () => ({ seedIfEmpty: seedMock }));
  // Importar en la misma generación de módulos que `index.ts` para que la
  // comprobación `instanceof` del fail-fast use la misma identidad de clase.
  const credentialModule = await import("@/lib/seed-credentials");
  SeedCredentialsError = credentialModule.SeedCredentialsError;
  const indexModule = await import("./index");
  getDb = indexModule.getDb;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("getDb: arranque tolerante a fallas transitorias", () => {
  it("no envenena la instancia: tras una falla transitoria, la siguiente llamada reintenta", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    migrateMock.mockRejectedValue(new Error("transitorio"));

    await expect(getDb()).rejects.toThrow("transitorio");

    // El entorno se recupera (red/lock): una llamada nueva debe reintentar
    // en lugar de devolver para siempre la promesa rechazada cacheada.
    migrateMock.mockReset();
    migrateMock.mockResolvedValue(undefined);
    await expect(getDb()).resolves.toBeDefined();
  });

  it("espacia los intentos de migración con una espera real antes de reintentar", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const llamadas: number[] = [];
    migrateMock.mockImplementation(async () => {
      llamadas.push(Date.now());
      if (llamadas.length === 1) throw new Error("lock transitorio");
    });

    await expect(getDb()).resolves.toBeDefined();
    expect(llamadas.length).toBe(2);
    const primera = llamadas[0] ?? 0;
    const segunda = llamadas[1] ?? 0;
    expect(segunda - primera).toBeGreaterThanOrEqual(200);
  });

  it("una única inicialización compartida entre llamadas concurrentes", async () => {
    migrateMock.mockResolvedValue(undefined);

    const p1 = getDb();
    const p2 = getDb();
    expect(p1).toBe(p2);
    const db1 = await p1;
    expect(await getDb()).toBe(db1);
    expect(migrateMock).toHaveBeenCalledTimes(1);
    expect(seedMock).toHaveBeenCalledTimes(1);
  });

  it("propaga SeedCredentialsError sin envolverla (fail-fast de producción)", async () => {
    migrateMock.mockResolvedValue(undefined);
    seedMock.mockRejectedValue(new SeedCredentialsError("faltan ADMIN_*"));

    await expect(getDb()).rejects.toBeInstanceOf(SeedCredentialsError);
  });
});
