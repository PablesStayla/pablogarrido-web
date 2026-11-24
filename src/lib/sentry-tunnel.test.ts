import { describe, expect, it, vi } from "vitest";
import { handleMonitoringPost, type MonitoringRequestLike } from "./sentry-tunnel";

const VALID_DSN = "https://pub1234@o555.ingest.us.sentry.io/424242";
const VALID_ENVELOPE = `${JSON.stringify({ dsn: VALID_DSN, event_id: "evt1" })}\n{"type":"event"}\n{"message":"boom"}`;

function makeRequest(options: {
  body?: string | Uint8Array;
  origin?: string | null;
  host?: string;
  fetchSite?: string;
  contentEncoding?: string;
  contentLength?: string;
  streamChunks?: Uint8Array[];
}): MonitoringRequestLike {
  const headers = new Headers();
  headers.set("host", options.host ?? "pablogarrido.cl");
  if (options.origin !== null) {
    headers.set("origin", options.origin ?? "https://pablogarrido.cl");
  }
  if (options.fetchSite) headers.set("sec-fetch-site", options.fetchSite);
  if (options.contentEncoding) headers.set("content-encoding", options.contentEncoding);
  if (options.contentLength) headers.set("content-length", options.contentLength);
  headers.set("cookie", "pegm_session=secreto");
  headers.set("authorization", "Bearer secreto");

  const bytes =
    options.body instanceof Uint8Array
      ? options.body
      : new TextEncoder().encode(options.body ?? VALID_ENVELOPE);

  const stream = options.streamChunks
    ? new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of options.streamChunks ?? []) controller.enqueue(chunk);
          controller.close();
        },
      })
    : null;

  return {
    headers,
    nextUrl: { origin: "https://pablogarrido.cl", protocol: "https:" },
    body: stream,
    async arrayBuffer() {
      return new Uint8Array(bytes).buffer;
    },
  };
}

describe("handleMonitoringPost", () => {
  it("responde 503 cuando NEXT_PUBLIC_SENTRY_DSN no está configurado o es inválido", async () => {
    const fetchMock = vi.fn();
    const resUnset = await handleMonitoringPost(makeRequest({}), {
      dsn: undefined,
      fetchImpl: fetchMock,
    });
    const resInvalid = await handleMonitoringPost(makeRequest({}), {
      dsn: "http://localhost/123",
      fetchImpl: fetchMock,
    });

    expect(resUnset.status).toBe(503);
    expect(resInvalid.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bloquea peticiones cross-origin con 403", async () => {
    const fetchMock = vi.fn();
    const res = await handleMonitoringPost(
      makeRequest({ origin: "https://malicioso.example", fetchSite: "cross-site" }),
      { dsn: VALID_DSN, fetchImpl: fetchMock },
    );

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza content-encoding comprimido y cuerpos sobre el límite", async () => {
    const fetchMock = vi.fn();
    const resGzip = await handleMonitoringPost(makeRequest({ contentEncoding: "gzip" }), {
      dsn: VALID_DSN,
      fetchImpl: fetchMock,
    });
    const resHeaderTooBig = await handleMonitoringPost(makeRequest({ contentLength: "999999" }), {
      dsn: VALID_DSN,
      maxBytes: 256,
      fetchImpl: fetchMock,
    });
    const resStreamTooBig = await handleMonitoringPost(
      makeRequest({
        streamChunks: [new Uint8Array(150), new Uint8Array(150)],
      }),
      { dsn: VALID_DSN, maxBytes: 256, fetchImpl: fetchMock },
    );

    expect(resGzip.status).toBe(400);
    expect(resHeaderTooBig.status).toBe(413);
    expect(resStreamTooBig.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza sobres con DSN distinto al configurado (protección SSRF)", async () => {
    const fetchMock = vi.fn();
    const ssrfEnvelope = `${JSON.stringify({ dsn: "https://pub1234@otro.ingest.sentry.io/424242" })}\n{}`;
    const res = await handleMonitoringPost(makeRequest({ body: ssrfEnvelope }), {
      dsn: VALID_DSN,
      fetchImpl: fetchMock,
    });

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reenvía sobres válidos al endpoint canónico sin filtrar cookies ni redirecciones", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }));
    const res = await handleMonitoringPost(makeRequest({ fetchSite: "same-origin" }), {
      dsn: VALID_DSN,
      fetchImpl: fetchMock,
    });

    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe("https://o555.ingest.us.sentry.io/api/424242/envelope/");
    expect(init?.method).toBe("POST");
    expect(init?.redirect).toBe("error");
    expect(init?.headers).toEqual({ "Content-Type": "application/x-sentry-envelope" });
  });

  it("propaga 429 con cabeceras de backoff y convierte fallos de upstream o red en 502", async () => {
    const resRateLimit = await handleMonitoringPost(makeRequest({}), {
      dsn: VALID_DSN,
      fetchImpl: vi.fn(
        async () =>
          new Response(null, {
            status: 429,
            headers: {
              "retry-after": "60",
              "x-sentry-rate-limits": "60:error:project",
              "x-internal-debug": "no-propagar",
            },
          }),
      ),
    });
    const resServerErr = await handleMonitoringPost(makeRequest({}), {
      dsn: VALID_DSN,
      fetchImpl: vi.fn(async () => new Response(null, { status: 500 })),
    });
    const resNetworkErr = await handleMonitoringPost(makeRequest({}), {
      dsn: VALID_DSN,
      fetchImpl: vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    });

    expect(resRateLimit.status).toBe(429);
    expect(resRateLimit.headers.get("retry-after")).toBe("60");
    expect(resRateLimit.headers.get("x-sentry-rate-limits")).toBe("60:error:project");
    expect(resRateLimit.headers.get("x-internal-debug")).toBeNull();
    expect(resServerErr.status).toBe(502);
    expect(resNetworkErr.status).toBe(502);
  });
});
