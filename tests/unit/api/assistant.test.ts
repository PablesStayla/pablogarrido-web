import { afterEach, describe, expect, it, vi } from "vitest";

const consumeRateLimitMock = vi.fn();
const llmConfiguredMock = vi.fn();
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

vi.mock("@sentry/nextjs", () => ({
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/db", () => ({ tryGetPool: async () => null }));
vi.mock("@/lib/data", () => ({
  getPublishedCourses: async () => [],
  getPublishedTemplates: async () => [],
  getProjects: async () => [],
}));
vi.mock("@/lib/assistant/llm", () => ({
  llmConfigured: () => llmConfiguredMock(),
  llmAnswer: vi.fn(),
  llmAnswerStream: vi.fn(),
}));
vi.mock("@/lib/assistant/telemetry", () => ({
  recordAssistantEvent: (...args: unknown[]) => recordAssistantEventMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientIp: () => "198.51.100.5",
  rateLimitKey: (scope: string, id: string) => `${scope}:${id}`,
  consumeRateLimit: (...args: unknown[]) => consumeRateLimitMock(...args),
}));

import { NextRequest } from "next/server";
import { POST } from "../../../apps/web/src/app/api/assistant/route";

function makeReq(opts: { origin?: string; headers?: Record<string, string>; body?: unknown }) {
  const headers = new Headers({
    origin: opts.origin ?? "https://pegm.cl",
    "user-agent": "Mozilla/5.0 Chrome/130.0.0.0",
    ...opts.headers,
  });
  return new NextRequest("https://pegm.cl/api/assistant", {
    method: "POST",
    headers,
    body: typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body),
  });
}

describe("POST /api/assistant", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("aplica perímetro (403 cross-origin, 204 bot) y rate limit (429)", async () => {
    const cross = await POST(
      makeReq({
        origin: "https://otro.example",
        body: { locale: "es", messages: [{ role: "user", content: "Hola" }] },
      }),
    );
    expect(cross.status).toBe(403);

    const bot = await POST(
      makeReq({
        headers: { "user-agent": "Googlebot/2.1" },
        body: { locale: "es", messages: [{ role: "user", content: "Hola" }] },
      }),
    );
    expect(bot.status).toBe(204);

    consumeRateLimitMock.mockResolvedValueOnce(false);
    const limited = await POST(
      makeReq({ body: { locale: "es", messages: [{ role: "user", content: "Hola" }] } }),
    );
    expect(limited.status).toBe(429);
  });

  it("valida payload (400/413) y exige turno final de usuario", async () => {
    consumeRateLimitMock.mockResolvedValue(true);

    const oversized = await POST(makeReq({ body: "x".repeat(30_000) }));
    expect(oversized.status).toBe(413);

    const invalid = await POST(makeReq({ body: "{malformed" }));
    expect(invalid.status).toBe(400);

    const noUser = await POST(
      makeReq({
        body: { locale: "es", messages: [{ role: "assistant", content: "Hola" }] },
      }),
    );
    expect(noUser.status).toBe(400);
    expect(await noUser.json()).toEqual({ error: "missing_user_message" });
  });

  it("acepta historiales con respuestas largas del asistente (las recorta)", async () => {
    consumeRateLimitMock.mockResolvedValue(true);
    llmConfiguredMock.mockReturnValue(false);
    const res = await POST(
      makeReq({
        body: {
          locale: "es",
          messages: [
            { role: "user", content: "¿Qué experiencia tiene Pablo?" },
            { role: "assistant", content: "Experiencia detallada. ".repeat(80) },
            { role: "user", content: "¿Y qué proyectos tiene?" },
          ],
        },
      }),
    );
    expect(res.status).toBe(200);

    const userTooLong = await POST(
      makeReq({ body: { locale: "es", messages: [{ role: "user", content: "x".repeat(601) }] } }),
    );
    expect(userTooLong.status).toBe(400);
  });

  it("responde con recuperación local en JSON y en streaming SSE", async () => {
    consumeRateLimitMock.mockResolvedValue(true);
    llmConfiguredMock.mockReturnValue(false);

    const jsonRes = await POST(
      makeReq({
        body: {
          locale: "es",
          messages: [{ role: "user", content: "¿Qué experiencia tiene Pablo en metalurgia?" }],
        },
      }),
    );
    expect(jsonRes.status).toBe(200);
    const data = (await jsonRes.json()) as { mode: string; reply: string; sources: string[] };
    expect(data.mode).toBe("retrieval");
    expect(data.reply.length).toBeGreaterThan(20);

    const sseRes = await POST(
      makeReq({
        body: {
          locale: "es",
          stream: true,
          messages: [{ role: "user", content: "¿Cómo contactar a Pablo?" }],
        },
      }),
    );
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get("content-type")).toContain("text/event-stream");
    const streamText = await sseRes.text();
    expect(streamText).toContain("event: meta");
    expect(streamText).toContain("event: delta");
    expect(streamText).toContain("event: done");
  });
});
