import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type GetDb = typeof import("./index")["getDb"];
let getDb: GetDb;
let queryMock: ReturnType<typeof vi.fn>;
let endMock: ReturnType<typeof vi.fn>;
let seedMock: ReturnType<typeof vi.fn>;
let poolConstructor: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/pegm_e2e");
  vi.stubEnv("PEGM_APP", "admin");
  queryMock = vi.fn(async () => ({ rows: [] }));
  endMock = vi.fn(async () => undefined);
  seedMock = vi.fn(async () => undefined);
  poolConstructor = vi.fn(function poolMock() {
    return { query: queryMock, end: endMock };
  });
  vi.doMock("pg", () => ({ Pool: poolConstructor }));
  vi.doMock("drizzle-orm/node-postgres", () => ({ drizzle: vi.fn(() => ({})) }));
  vi.doMock("./seed", () => ({
    seedIfEmpty: seedMock,
    ensureAdminUser: vi.fn(async () => undefined),
  }));
  const db = await import("./index");
  getDb = db.getDb;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("getDb: PostgreSQL connection safety", () => {
  it("rechaza desactivar TLS en una base remota", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@db.example.com/postgres?sslmode=disable");
    await expect(getDb()).rejects.toThrow("TLS");
  });
  it("verifica CA y hostname para la conexión remota", async () => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://test:test@db.example.com/postgres?sslmode=verify-full",
    );
    vi.stubEnv("DATABASE_SSL_CA", "test-ca");
    await getDb();
    expect(poolConstructor.mock.calls[0][0]).toMatchObject({
      ssl: { rejectUnauthorized: true, ca: "test-ca" },
    });
    expect(poolConstructor.mock.calls[0][0].connectionString).not.toContain("sslmode");
  });
  it("rechaza el arranque sin DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");
    await expect(getDb()).rejects.toThrow("DATABASE_URL");
  });
  it("rechaza DB no migrada antes de crear usuarios", async () => {
    queryMock.mockRejectedValue(new Error('relation "settings" does not exist'));
    await expect(getDb()).rejects.toThrow("settings");
    expect(seedMock).not.toHaveBeenCalled();
    expect(endMock).toHaveBeenCalled();
  });
  it("reintenta en una solicitud nueva después de una caída", async () => {
    queryMock.mockRejectedValueOnce(new Error("red transitoria"));
    await expect(getDb()).rejects.toThrow("red transitoria");
    await expect(getDb()).resolves.toBeDefined();
    expect(poolConstructor).toHaveBeenCalledTimes(2);
  });
  it("comparte el singleton entre solicitudes simultáneas", async () => {
    const p1 = getDb();
    const p2 = getDb();
    expect(p1).toBe(p2);
    expect(await p1).toBe(await getDb());
    expect(poolConstructor).toHaveBeenCalledTimes(1);
    expect(seedMock).toHaveBeenCalledTimes(1);
  });
  it("no siembra usuarios cuando la app es pública", async () => {
    vi.stubEnv("PEGM_APP", "web");
    await getDb();
    expect(seedMock).not.toHaveBeenCalled();
  });
  it("propaga los fallos de inicialización de usuarios", async () => {
    seedMock.mockRejectedValue(new Error("sin credenciales seguras"));
    await expect(getDb()).rejects.toThrow("sin credenciales seguras");
    expect(endMock).toHaveBeenCalled();
  });
});
