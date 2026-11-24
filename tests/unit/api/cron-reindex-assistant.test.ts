import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();
const reindexAssistantMock = vi.fn();

vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/assistant/reindex", () => ({
  reindexAssistant: (...args: unknown[]) => reindexAssistantMock(...args),
}));

import { GET } from "../../../apps/admin/src/app/api/cron/reindex-assistant/route";

describe("GET /api/cron/reindex-assistant", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("exige Bearer CRON_SECRET y LLM_API_KEY", async () => {
    vi.stubEnv("CRON_SECRET", "cron-secret");
    vi.stubEnv("LLM_API_KEY", "");

    const unauth = await GET(new Request("https://admin.pegm.cl/api/cron/reindex-assistant"));
    expect(unauth.status).toBe(401);

    const noKey = await GET(
      new Request("https://admin.pegm.cl/api/cron/reindex-assistant", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(noKey.status).toBe(503);
  });

  it("reingesta el corpus en 200 y responde 500 si falla", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "cron-secret");
    vi.stubEnv("LLM_API_KEY", "fake-key");
    getDbMock.mockResolvedValue({});
    reindexAssistantMock.mockResolvedValueOnce({ chunks: 24, source: "db" });

    const ok = await GET(
      new Request("https://admin.pegm.cl/api/cron/reindex-assistant", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, chunks: 24 });

    reindexAssistantMock.mockRejectedValueOnce(new Error("embedding error"));
    const fail = await GET(
      new Request("https://admin.pegm.cl/api/cron/reindex-assistant", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(fail.status).toBe(500);
    logSpy.mockRestore();
    errSpy.mockRestore();
  });
});
