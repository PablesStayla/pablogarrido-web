import { afterEach, describe, expect, it, vi } from "vitest";

const consumeRateLimitMock = vi.fn();
const recordAssistantEventMock = vi.fn();

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => unknown) => {
      void fn();
    },
  };
});
vi.mock("@/lib/assistant/telemetry", () => ({
  recordAssistantEvent: (...args: unknown[]) => recordAssistantEventMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientIp: () => "198.51.100.8",
  rateLimitKey: (scope: string, id: string) => `${scope}:${id}`,
  consumeRateLimit: (...args: unknown[]) => consumeRateLimitMock(...args),
}));

import { NextRequest } from "next/server";
import { POST } from "../../../apps/web/src/app/api/assistant/feedback/route";

function makeReq(opts: { origin?: string; headers?: Record<string, string>; body?: unknown }) {
  return new NextRequest("https://pegm.cl/api/assistant/feedback", {
    method: "POST",
    headers: new Headers({
      origin: opts.origin ?? "https://pegm.cl",
      "user-agent": "Mozilla/5.0 Chrome/130.0",
      ...opts.headers,
    }),
    body: typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body),
  });
}

describe("POST /api/assistant/feedback", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("aplica perímetro (403, 204), rate limit (429) y validación (400, 413)", async () => {
    const cross = await POST(makeReq({ origin: "https://otro.example", body: {} }));
    expect(cross.status).toBe(403);

    const bot = await POST(makeReq({ headers: { "user-agent": "bingbot/2.0" }, body: {} }));
    expect(bot.status).toBe(204);

    consumeRateLimitMock.mockResolvedValueOnce(false);
    const limited = await POST(makeReq({ body: {} }));
    expect(limited.status).toBe(429);

    consumeRateLimitMock.mockResolvedValue(true);
    const huge = await POST(makeReq({ body: "a".repeat(9000) }));
    expect(huge.status).toBe(413);

    const badJson = await POST(makeReq({ body: "{bad" }));
    expect(badJson.status).toBe(400);
  });

  it("registra telemetría y reporta feedback válido con 200", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    consumeRateLimitMock.mockResolvedValue(true);

    const res = await POST(
      makeReq({
        body: {
          rating: "up",
          mode: "retrieval",
          locale: "es",
          question: "¿Qué proyectos tiene Pablo?",
          answer: "Simulación CFD y flotación.",
          page: "/proyectos",
        },
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(recordAssistantEventMock).toHaveBeenCalledWith("assistant_feedback", "up", "/proyectos");
    expect(infoSpy).toHaveBeenCalledTimes(1);
    infoSpy.mockRestore();
  });
});
