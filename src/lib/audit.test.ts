import { afterEach, describe, expect, it, vi } from "vitest";

const insertValuesMock = vi.fn();
const deleteWhereMock = vi.fn();
const headersMock = vi.fn();

vi.mock("next/headers", () => ({
  headers: () => headersMock(),
}));

vi.mock("@/db", () => ({
  getDb: async () => ({
    insert: () => ({ values: insertValuesMock }),
    delete: () => ({ where: deleteWhereMock }),
  }),
}));

import { audit, purgeOldAuditLog } from "./audit";

describe("audit", () => {
  afterEach(() => {
    insertValuesMock.mockReset();
    deleteWhereMock.mockReset();
    headersMock.mockReset();
  });

  it("registra la auditoría con IP hasheada, user-agent acotado y diff serializado", async () => {
    const longUa = `Mozilla/${"x".repeat(400)}`;
    headersMock.mockResolvedValue(
      new Headers({ "x-forwarded-for": "203.0.113.42, 10.0.0.1", "user-agent": longUa }),
    );
    insertValuesMock.mockResolvedValue(undefined);

    await audit({
      userEmail: "admin@pegm.cl",
      action: "actualizó",
      entity: "proyecto",
      detail: "Flotación",
      event: "content.update",
      before: { title: "Antes" },
      after: { title: "Después" },
    });

    expect(insertValuesMock).toHaveBeenCalledTimes(1);
    const row = insertValuesMock.mock.calls[0][0] as Record<string, string>;
    expect(row.userEmail).toBe("admin@pegm.cl");
    expect(row.ipHash).not.toContain("203.0.113.42");
    expect(row.ipHash.length).toBeGreaterThan(10);
    expect(row.userAgent).toHaveLength(300);
    expect(JSON.parse(row.diff)).toEqual({
      before: { title: "Antes" },
      after: { title: "Después" },
    });
  });

  it("deja diff vacío cuando no hay before ni after y purga registros antiguos", async () => {
    headersMock.mockResolvedValue(new Headers());
    insertValuesMock.mockResolvedValue(undefined);
    deleteWhereMock.mockResolvedValue(undefined);

    await audit({
      userEmail: "admin@pegm.cl",
      action: "inició sesión",
      entity: "sesión",
      event: "auth.login_success",
    });

    const row = insertValuesMock.mock.calls[0][0] as Record<string, string>;
    expect(row.diff).toBe("");
    expect(row.detail).toBe("");

    await purgeOldAuditLog();
    expect(deleteWhereMock).toHaveBeenCalledTimes(1);
  });
});

describe("audit: caracterización de valores ausentes", () => {
  afterEach(() => {
    insertValuesMock.mockReset();
    headersMock.mockReset();
  });

  it("sin user-agent, detalle ni diff guarda cadenas vacías", async () => {
    headersMock.mockResolvedValue(new Headers({ "x-forwarded-for": "203.0.113.42" }));
    insertValuesMock.mockResolvedValue(undefined);
    await audit({ userEmail: "a@b.cl", action: "x", entity: "y", event: "content.update" });
    const row = insertValuesMock.mock.calls[0][0] as Record<string, string>;
    expect(row).toMatchObject({ userAgent: "", detail: "", diff: "" });
  });

  it("con solo before o solo after serializa el lado ausente como null", async () => {
    headersMock.mockResolvedValue(new Headers());
    insertValuesMock.mockResolvedValue(undefined);
    await audit({ userEmail: "a", action: "x", entity: "y", event: "e", after: { t: 1 } });
    await audit({ userEmail: "a", action: "x", entity: "y", event: "e", before: null });
    const [conAfter, conBeforeNull] = insertValuesMock.mock.calls.map(
      ([row]) => (row as Record<string, string>).diff,
    );
    expect(JSON.parse(conAfter)).toEqual({ before: null, after: { t: 1 } });
    expect(JSON.parse(conBeforeNull)).toEqual({ before: null, after: null });
  });
});
