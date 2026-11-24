import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();
const generateAiSuggestionsMock = vi.fn();
const suggestionsConfiguredMock = vi.fn();

vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/ai-suggestions", () => ({
  generateAiSuggestions: (...args: unknown[]) => generateAiSuggestionsMock(...args),
}));
vi.mock("@/lib/assistant/suggest", () => ({
  suggestionsConfigured: () => suggestionsConfiguredMock(),
}));

import { GET } from "../../../apps/admin/src/app/api/cron/ai-suggestions/route";

describe("GET /api/cron/ai-suggestions", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("exige CRON_SECRET válido y proveedor IA configurado", async () => {
    vi.stubEnv("CRON_SECRET", "cron-secret");

    const unauth = await GET(new Request("https://admin.pegm.cl/api/cron/ai-suggestions"));
    expect(unauth.status).toBe(401);

    suggestionsConfiguredMock.mockReturnValueOnce(false);
    const unconf = await GET(
      new Request("https://admin.pegm.cl/api/cron/ai-suggestions", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(unconf.status).toBe(503);
  });

  it("genera sugerencias y reporta conteo en 200 o error 500", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "cron-secret");
    suggestionsConfiguredMock.mockReturnValue(true);
    getDbMock.mockResolvedValue({});
    generateAiSuggestionsMock.mockResolvedValueOnce({ created: 3, rejected: 1 });

    const ok = await GET(
      new Request("https://admin.pegm.cl/api/cron/ai-suggestions", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, created: 3, rejected: 1 });

    generateAiSuggestionsMock.mockRejectedValueOnce(new Error("timeout"));
    const fail = await GET(
      new Request("https://admin.pegm.cl/api/cron/ai-suggestions", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(fail.status).toBe(500);
    logSpy.mockRestore();
    errSpy.mockRestore();
  });
});
