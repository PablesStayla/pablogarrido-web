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
