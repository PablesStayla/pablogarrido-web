import { afterEach, describe, expect, it, vi } from "vitest";
import { llmAnswer, llmConfigured } from "./llm";

const brief = "BRIEF";
const okBody = { choices: [{ message: { content: "Respuesta del modelo." } }] };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("llmAnswer (OpenAI-compatible opcional)", () => {
  it("llmConfigured refleja la clave", () => {
    vi.stubEnv("LLM_API_KEY", "");
    expect(llmConfigured()).toBe(false);
    vi.stubEnv("LLM_API_KEY", "sk-test");
    expect(llmConfigured()).toBe(true);
  });
  it("devuelve el contenido del primer choice", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify(okBody), { status: 200 }),
    ) as unknown as typeof fetch;
    const reply = await llmAnswer("Hola", [], brief, fetchMock);
    expect(reply).toBe("Respuesta del modelo.");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("ante un 500 del proveedor devuelve null (fallback a recuperación)", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    const fetchMock = vi.fn(
      async () => new Response("error", { status: 500 }),
    ) as unknown as typeof fetch;
    expect(await llmAnswer("Hola", [], brief, fetchMock)).toBeNull();
  });
  it("ante una excepción de red devuelve null", async () => {
    vi.stubEnv("LLM_API_KEY", "sk-test");
    const fetchMock = vi.fn(async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect(await llmAnswer("Hola", [], brief, fetchMock)).toBeNull();
  });
});
