import { afterEach, describe, expect, it, vi } from "vitest";
import { embedTexts } from "./embed";

const okJson = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("embedTexts", () => {
  it("usa el endpoint OpenAI-compatible y ordena por index", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    vi.stubEnv("LLM_BASE_URL", "https://api.openai.com/v1");
    vi.stubEnv("LLM_EMBEDDING_MODEL", "text-embedding-3-small");
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
        return okJson({
          data: [
            { index: 1, embedding: [0, 1] },
            { index: 0, embedding: [1, 0] },
          ],
        });
      }),
    );
    const vectors = await embedTexts(["a", "b"]);
    expect(calls[0].url).toBe("https://api.openai.com/v1/embeddings");
    expect(calls[0].body.input).toEqual(["a", "b"]);
    expect(calls[0].body.model).toBe("text-embedding-3-small");
    expect(vectors).toEqual([
      [1, 0],
      [0, 1],
    ]);
  });

  it("sin LLM_BASE_URL usa el endpoint compatible de Google (misma clave que el chat)", async () => {
    vi.stubEnv("LLM_API_KEY", "gemini-key");
    vi.stubEnv("LLM_BASE_URL", "");
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        calls.push(String(url));
        return okJson({ data: [{ index: 0, embedding: [1, 2] }] });
      }),
    );
    await embedTexts(["hola"]);
    expect(calls[0]).toBe("https://generativelanguage.googleapis.com/v1beta/openai/embeddings");
  });

  it("compat fallido en host de Google cae al endpoint nativo", async () => {
    vi.stubEnv("LLM_API_KEY", "gemini-key");
    vi.stubEnv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai");
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        calls.push(String(url));
        if (String(url).endsWith("/embeddings")) return new Response("nope", { status: 400 });
        return okJson({ embedding: { values: [0.5, 0.25, 1] } });
      }),
    );
    const vectors = await embedTexts(["hola"], "RETRIEVAL_QUERY");
    expect(calls[0]).toContain("/openai/embeddings");
    expect(calls[1]).toContain(":embedContent");
    expect(vectors).toEqual([[0.5, 0.25, 1]]);
  });

  it("compat fallido en host no-Google lanza error tipado", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    vi.stubEnv("LLM_BASE_URL", "https://api.openai.com/v1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 })),
    );
    await expect(embedTexts(["x"])).rejects.toThrow(/HTTP 500/);
  });

  it("lista vacía no llama a la red", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await embedTexts([])).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("embedTexts: ruta nativa de Google (fija el comportamiento)", () => {
  const googleCompatFails = (native: (url: string, body: string) => Response) => {
    vi.stubEnv("LLM_API_KEY", "gemini-key");
    vi.stubEnv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai");
    const calls: Array<{ url: string; body: string; headers: Record<string, string> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        const body = String(init.body);
        calls.push({ url, body, headers: init.headers as Record<string, string> });
        if (url.endsWith("/embeddings")) return new Response("caído", { status: 500 });
        return native(url, body);
      }),
    );
    return calls;
  };

  it("embebe texto por texto, en orden, con taskType y la clave en ambas cabeceras", async () => {
    const calls = googleCompatFails((_url, body) =>
      okJson({ embedding: { values: [JSON.parse(body).content.parts[0].text.length, "2"] } }),
    );
    const vectors = await embedTexts(["a", "bbb"], "RETRIEVAL_QUERY");
    expect(vectors).toEqual([
      [1, 2],
      [3, 2],
    ]);
    const native = calls.filter((c) => c.url.includes(":embedContent"));
    expect(native).toHaveLength(2);
    expect(native[0].url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
    );
    expect(JSON.parse(native[0].body)).toMatchObject({
      taskType: "RETRIEVAL_QUERY",
      outputDimensionality: 768,
    });
    expect(native[0].headers["x-goog-api-key"]).toBe("gemini-key");
    expect(native[0].headers.Authorization).toBe("Bearer gemini-key");
  });

  it("lanza si la respuesta nativa no trae vector o lo trae vacío", async () => {
    googleCompatFails(() => okJson({ embedding: {} }));
    await expect(embedTexts(["a"])).rejects.toThrow("respuesta nativa sin vector");
    vi.unstubAllGlobals();
    googleCompatFails(() => okJson({ embedding: { values: [] } }));
    await expect(embedTexts(["a"])).rejects.toThrow("respuesta nativa sin vector");
  });

  it("propaga el error HTTP de la ruta nativa", async () => {
    googleCompatFails(() => new Response("cuota", { status: 429 }));
    await expect(embedTexts(["a"])).rejects.toThrow("embeddings HTTP 429");
  });
});
