import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();

vi.mock("@/db", () => ({ getDb: () => getDbMock() }));

import { GET } from "../../../apps/web/src/app/api/health/route";

describe("GET /api/health", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("responde 200 cuando la base de datos responde", async () => {
    getDbMock.mockResolvedValue({ execute: async () => ({ rows: [{ "?column?": 1 }] }) });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true, db: "up" });
  });

  it("responde 503 sin filtrar detalles internos cuando la BD falla", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    getDbMock.mockRejectedValue(new Error("password authentication failed for user postgres"));

    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({ ok: false, db: "down" });
    expect(JSON.stringify(body)).not.toContain("postgres");
    errSpy.mockRestore();
  });
});
