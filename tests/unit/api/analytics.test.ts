import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();
const afterMock = vi.fn();
const verifySessionTokenMock = vi.fn();

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => unknown) => afterMock(fn),
  };
});

vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/auth", () => ({
  SESSION_COOKIE: "__Host-pegm_session",
  verifySessionToken: (token: string) => verifySessionTokenMock(token),
}));

import { NextRequest } from "next/server";
import { POST } from "../../../apps/web/src/app/api/analytics/route";

const VALID_PAYLOAD = {
  sessionId: "11111111-1111-4111-8111-111111111111",
  source: "direct",
  campaign: "",
  events: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      pageId: "33333333-3333-4333-8333-333333333333",
      name: "pageview",
      path: "/",
      label: "",
      value: 0,
      activeSeconds: 5,
      scrollDepth: 25,
    },
  ],
};

function makeReq(opts: {
  url?: string;
  origin?: string;
  headers?: Record<string, string>;
  body?: string;
}) {
  const url = opts.url ?? "https://pegm.cl/api/analytics";
  const headers = new Headers({
    origin: opts.origin ?? "https://pegm.cl",
    "user-agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15",
    ...opts.headers,
  });
  return new NextRequest(url, {
    method: "POST",
    headers,
    body: opts.body ?? JSON.stringify(VALID_PAYLOAD),
  });
}

describe("POST /api/analytics", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("rechaza peticiones cross-origin con 403 y silencia con 204 ante DNT/GPC/bots/desactivado", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://user:pass@localhost:5432/db");

    const cross = await POST(makeReq({ origin: "https://otro-sitio.example" }));
    expect(cross.status).toBe(403);

    const dnt = await POST(makeReq({ headers: { dnt: "1" } }));
    expect(dnt.status).toBe(204);

    const gpc = await POST(makeReq({ headers: { "sec-gpc": "1" } }));
    expect(gpc.status).toBe(204);

    const bot = await POST(makeReq({ headers: { "user-agent": "Googlebot/2.1" } }));
    expect(bot.status).toBe(204);

    vi.stubEnv("ANALYTICS_DISABLED", "true");
    const disabled = await POST(makeReq({}));
    expect(disabled.status).toBe(204);
  });

  it("valida tamaño máximo (413) y esquema JSON (400)", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://user:pass@localhost:5432/db");

    const bigHeader = await POST(makeReq({ headers: { "content-length": "20000" } }));
    expect(bigHeader.status).toBe(413);

    const badJson = await POST(makeReq({ body: "{malformed" }));
    expect(badJson.status).toBe(400);

    const badSchema = await POST(
      makeReq({ body: JSON.stringify({ ...VALID_PAYLOAD, events: [] }) }),
    );
    expect(badSchema.status).toBe(400);
  });

  it("aplica límite por sesión (429) e ingesta eventos válidos (204)", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://user:pass@localhost:5432/db");
    vi.stubEnv("ANALYTICS_SECRET", "analytics-test-secret");

    getDbMock.mockResolvedValueOnce({
      select: () => ({
        from: () => ({
          where: async () => [{ n: 100 }],
        }),
      }),
    });
    const limited = await POST(makeReq({}));
    expect(limited.status).toBe(429);

    const onConflictMock = vi.fn(async () => undefined);
    getDbMock.mockResolvedValueOnce({
      select: () => ({
        from: () => ({
          where: async () => [{ n: 2 }],
        }),
      }),
      transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          insert: () => ({
            values: () => ({
              onConflictDoUpdate: onConflictMock,
            }),
          }),
        }),
    });

    const ok = await POST(makeReq({}));
    expect(ok.status).toBe(204);
    expect(onConflictMock).toHaveBeenCalledTimes(1);
    expect(afterMock).toHaveBeenCalledTimes(1);
  });
});
