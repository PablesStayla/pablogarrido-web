import { afterEach, describe, expect, it, vi } from "vitest";

const purgeOldAnalyticsEventsMock = vi.fn();
const purgeOldMessagesMock = vi.fn();
const purgeOldPaymentEventsMock = vi.fn();

vi.mock("@/lib/purge-analytics", () => ({
  purgeOldAnalyticsEvents: () => purgeOldAnalyticsEventsMock(),
  purgeOldMessages: () => purgeOldMessagesMock(),
  purgeOldPaymentEvents: () => purgeOldPaymentEventsMock(),
}));

import { GET } from "../../../apps/admin/src/app/api/cron/purge-analytics/route";

describe("GET /api/cron/purge-analytics", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("responde 503 si CRON_SECRET no está configurado", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await GET(new Request("https://admin.pegm.cl/api/cron/purge-analytics"));
    expect(res.status).toBe(503);
  });

  it("rechaza tokens faltantes o incorrectos con 401", async () => {
    vi.stubEnv("CRON_SECRET", "super-secret-cron");
    const res = await GET(
      new Request("https://admin.pegm.cl/api/cron/purge-analytics", {
        headers: { authorization: "Bearer wrong-token" },
      }),
    );
    expect(res.status).toBe(401);
    expect(purgeOldAnalyticsEventsMock).not.toHaveBeenCalled();
  });

  it("ejecuta la purga con Bearer válido y reporta registros eliminados", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "super-secret-cron");
    purgeOldAnalyticsEventsMock.mockResolvedValue(42);
    purgeOldMessagesMock.mockResolvedValue(3);
    purgeOldPaymentEventsMock.mockResolvedValue(7);

    const res = await GET(
      new Request("https://admin.pegm.cl/api/cron/purge-analytics", {
        headers: { authorization: "Bearer super-secret-cron" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      deleted: 42,
      messagesDeleted: 3,
      paymentEventsDeleted: 7,
    });
    logSpy.mockRestore();
  });

  it("responde 500 si la purga falla", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "super-secret-cron");
    purgeOldAnalyticsEventsMock.mockRejectedValue(new Error("db error"));

    const res = await GET(
      new Request("https://admin.pegm.cl/api/cron/purge-analytics", {
        headers: { authorization: "Bearer super-secret-cron" },
      }),
    );
    expect(res.status).toBe(500);
    errSpy.mockRestore();
  });
});
