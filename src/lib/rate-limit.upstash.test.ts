import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ getDb: vi.fn() }));

import { getDb } from "@/db";
import { consumeRateLimit, rateLimitKey, resetRateLimit } from "./rate-limit";

const KEY = rateLimitKey("assistant", "1.2.3.4");

function mockFetchSequence(handler: (url: string, body: unknown) => unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const result = handler(url, body);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubUpstashEnv() {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token-de-prueba");
}

/** Cadena drizzle mínima para la ruta Postgres (sin BD real). */
function stubPostgres(count: number) {
  const chain = {
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    onConflictDoUpdate: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{ count }]),
    delete: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue(undefined),
  };
  vi.mocked(getDb).mockResolvedValue(chain as never);
  return chain;
}

describe("rate-limit: backend Upstash", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubUpstashEnv();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("con Upstash configurado NO toca Postgres; INCR+EXPIRE NX en una tubería", async () => {
    const fetchMock = mockFetchSequence(() => [{ result: 3 }, { result: 1 }]);
    const allowed = await consumeRateLimit(KEY, 15, 60_000);
    expect(allowed).toBe(true);
    expect(getDb).not.toHaveBeenCalled();

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://upstash.test/pipeline");
    expect(init?.headers).toMatchObject({ authorization: "Bearer token-de-prueba" });
    const commands = JSON.parse(String(init?.body));
    expect(commands[0][0]).toBe("INCR");
    expect(String(commands[0][1])).toMatch(new RegExp(`^rl:${KEY}:\\d+$`));
    expect(commands[1]).toEqual(["EXPIRE", commands[0][1], 60, "NX"]);
  });

  it("permite hasta el límite y rechaza el exceso", async () => {
    mockFetchSequence(() => [{ result: 16 }, { result: 0 }]);
    expect(await consumeRateLimit(KEY, 15, 60_000)).toBe(false);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("ante un fallo de Upstash cae a Postgres (con warning)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 })),
    );
    const chain = stubPostgres(1);
    expect(await consumeRateLimit(KEY, 15, 60_000)).toBe(true);
    expect(getDb).toHaveBeenCalledOnce();
    expect(chain.returning).toHaveBeenCalledOnce();
  });

  it("ante un error INCR de Upstash también cae a Postgres", async () => {
    mockFetchSequence(() => [{ error: "READONLY replica" }, { result: 1 }]);
    stubPostgres(2);
    expect(await consumeRateLimit(KEY, 15, 60_000)).toBe(true);
    expect(getDb).toHaveBeenCalledOnce();
  });

  it("resetRateLimit limpia Postgres y los buckets Upstash", async () => {
    const fetchMock = mockFetchSequence((_url, body) => {
      const commands = body as Array<Array<string | number>>;
      if (commands[0][0] === "SCAN") {
        return [{ result: ["0", [`rl:${KEY}:1`, `rl:${KEY}:2`]] }];
      }
      if (commands[0][0] === "DEL") return [{ result: 1 }, { result: 1 }];
      throw new Error(`comando inesperado ${commands[0][0]}`);
    });
    const chain = stubPostgres(1);

    await resetRateLimit(KEY);

    expect(chain.delete).toHaveBeenCalledOnce();
    const pipelines = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(pipelines[0][0][0]).toBe("SCAN");
    expect(pipelines[0][0][3]).toBe(`rl:${KEY}:*`);
    expect(pipelines[1].map((c: Array<string>) => c[0])).toEqual(["DEL", "DEL"]);
  });

  it("resetRateLimit tolera que falle el barrido Upstash (best-effort)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("red caída"))),
    );
    const chain = stubPostgres(1);
    await expect(resetRateLimit(KEY)).resolves.toBeUndefined();
    expect(chain.delete).toHaveBeenCalledOnce();
  });
});
