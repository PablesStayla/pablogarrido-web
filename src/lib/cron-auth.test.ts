import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyCronRequest } from "./cron-auth";

describe("verifyCronRequest", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("responde 503 si CRON_SECRET no está definido", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = verifyCronRequest(new Request("https://admin.pegm.cl/api/cron/test"));
    expect(res?.status).toBe(503);
  });

  it("responde 401 con autorización faltante o distinta longitud/contenido", () => {
    vi.stubEnv("CRON_SECRET", "top-secret-123");
    expect(verifyCronRequest(new Request("https://admin.pegm.cl/api/cron/test"))?.status).toBe(401);
    expect(
      verifyCronRequest(
        new Request("https://admin.pegm.cl/api/cron/test", {
          headers: { authorization: "Bearer top-secret-999" },
        }),
      )?.status,
    ).toBe(401);
  });

  it("retorna null cuando el Bearer coincide exactamente", () => {
    vi.stubEnv("CRON_SECRET", "top-secret-123");
    const res = verifyCronRequest(
      new Request("https://admin.pegm.cl/api/cron/test", {
        headers: { authorization: "Bearer top-secret-123" },
      }),
    );
    expect(res).toBeNull();
  });
});
