import { afterEach, describe, expect, it, vi } from "vitest";
import { llmAnswer, llmAnswerStream, llmConfigured, parseSseDelta } from "./llm";

const chatOk = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("llmAnswer", () => {
  it("por defecto usa el endpoint OpenAI-compatible de Google y gemini-3.5-flash", async () => {
    vi.stubEnv("LLM_API_KEY", "gemini-test");
    // "" debe tomar el default (|| trata la cadena vacía como ausente).
    vi.stubEnv("LLM_BASE_URL", "");
    vi.stubEnv("LLM_MODEL", "");
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl: typeof fetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return chatOk({ choices: [{ message: { content: "Respuesta de prueba." } }] });
    }) as unknown as typeof fetch;
    const out = await llmAnswer(
      "¿Qué sabe Pablo?",
      [{ role: "user", content: "hola" }],
      "brief",
      fetchImpl,
    );
    expect(out).toBe("Respuesta de prueba.");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    );
    const sent = JSON.parse(String(calls[0].init.body)) as {
      model: string;
      messages: unknown[];
      reasoning_effort?: string;
    };
    expect(sent.model).toBe("gemini-3.5-flash");
    expect(sent.reasoning_effort).toBe("low");
    expect(sent.messages[0]).toEqual({ role: "system", content: "brief" });
  });

  it("respeta LLM_BASE_URL y LLM_MODEL explícitos (p. ej. OpenAI)", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    vi.stubEnv("LLM_BASE_URL", "https://api.openai.com/v1/");
    vi.stubEnv("LLM_MODEL", "gpt-4o-mini");
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl: typeof fetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return chatOk({ choices: [{ message: { content: "ok" } }] });
    }) as unknown as typeof fetch;
    await llmAnswer("hola", [], "brief", fetchImpl);
    expect(calls[0].url).toBe("https://api.openai.com/v1/chat/completions");
    const sent = JSON.parse(String(calls[0].init.body)) as {
      model: string;
      reasoning_effort?: string;
    };
    expect(sent.model).toBe("gpt-4o-mini");
    // reasoning_effort solo se envía al endpoint de Google (gpt-4o-mini no lo admite).
    expect(sent.reasoning_effort).toBeUndefined();
  });

  it("ante fallo HTTP o red devuelve null (nunca lanza)", async () => {
    vi.stubEnv("LLM_API_KEY", "gemini-test");
    vi.stubEnv("LLM_BASE_URL", "");
    vi.stubEnv("LLM_MODEL", "");
    const failing: typeof fetch = vi.fn(
      async () => new Response("boom", { status: 500 }),
    ) as unknown as typeof fetch;
    expect(await llmAnswer("hola", [], "brief", failing)).toBeNull();
    const throwing: typeof fetch = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    expect(await llmAnswer("hola", [], "brief", throwing)).toBeNull();
  });
});

describe("llmAnswerStream y parseSseDelta", () => {
  it("parsea deltas SSE válidos e ignora líneas vacías o [DONE]", () => {
    expect(parseSseDelta('data: {"choices":[{"delta":{"content":"Hola "}}]}')).toBe("Hola ");
    expect(parseSseDelta("data: [DONE]")).toBeNull();
    expect(parseSseDelta(": keepalive")).toBeNull();
  });

  it("emite fragmentos incrementalmente desde un stream SSE", async () => {
    vi.stubEnv("LLM_API_KEY", "gemini-test");
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hola "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"mundo"}}]}\n\n',
      "data: [DONE]\n\n",
    ];
    const body = new ReadableStream({
      start(controller) {
        const enc = new TextEncoder();
        for (const chunk of sse) controller.enqueue(enc.encode(chunk));
        controller.close();
      },
    });
    const fetchImpl: typeof fetch = vi.fn(
      async () => new Response(body, { status: 200 }),
    ) as unknown as typeof fetch;
    const chunks: string[] = [];
    for await (const delta of llmAnswerStream("hola", [], "brief", { fetchImpl })) {
      chunks.push(delta);
    }
    expect(chunks.join("")).toBe("Hola mundo");
  });
});

describe("llmConfigured", () => {
  it("es true solo con LLM_API_KEY y false con cadena vacía", () => {
    vi.stubEnv("LLM_API_KEY", "gemini-test");
    expect(llmConfigured()).toBe(true);
    vi.stubEnv("LLM_API_KEY", "");
    expect(llmConfigured()).toBe(false);
  });
});
