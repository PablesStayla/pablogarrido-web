import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractGeminiError,
  type GeminiClientLike,
  geminiChatReply,
  geminiConfigured,
  toGeminiHistory,
} from "./gemini";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("geminiConfigured", () => {
  it("detecta GEMINI_API_KEY real e ignora espacios vacíos o placeholders del contenedor", () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    expect(geminiConfigured()).toBe(true);
    vi.stubEnv("GEMINI_API_KEY", "   ");
    expect(geminiConfigured()).toBe(false);
    vi.stubEnv("GEMINI_API_KEY", "MY_GEMINI_API_KEY");
    expect(geminiConfigured()).toBe(false);
    vi.stubEnv("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY");
    expect(geminiConfigured()).toBe(false);
  });
});

describe("toGeminiHistory", () => {
  it("convierte assistant -> model y descarta turnos model iniciales", () => {
    const out = toGeminiHistory([
      { role: "assistant", content: "Saludo inicial" },
      { role: "user", content: "¿Qué proyectos tiene?" },
      { role: "assistant", content: "Trabajó en CODELCO." },
    ]);

    expect(out).toEqual([
      { role: "user", parts: [{ text: "¿Qué proyectos tiene?" }] },
      { role: "model", parts: [{ text: "Trabajó en CODELCO." }] },
    ]);
  });
});

describe("geminiChatReply", () => {
  it("crea un chat con systemInstruction, historial y llama sendMessage", async () => {
    const createMock = vi.fn();
    const sendMock = vi.fn().mockResolvedValue({ text: "Respuesta desde Gemini." });

    const client: GeminiClientLike = {
      chats: {
        create(params) {
          createMock(params);
          return { sendMessage: sendMock };
        },
      },
    };

    const result = await geminiChatReply({
      question: "¿Y su experiencia en CFD?",
      history: [
        { role: "user", content: "Hola" },
        { role: "assistant", content: "Hola, ¿en qué te ayudo?" },
      ],
      systemInstruction: "Eres el asistente de Pablo.",
      model: "gemini-4-hydrogen",
      client,
    });

    expect(result).toEqual({ ok: true, reply: "Respuesta desde Gemini." });
    expect(createMock).toHaveBeenCalledWith({
      model: "gemini-4-hydrogen",
      history: [
        { role: "user", parts: [{ text: "Hola" }] },
        { role: "model", parts: [{ text: "Hola, ¿en qué te ayudo?" }] },
      ],
      config: { systemInstruction: "Eres el asistente de Pablo." },
    });
    expect(sendMock).toHaveBeenCalledWith({ message: "¿Y su experiencia en CFD?" });
  });

  it("reintenta una vez ante errores transitorios y traduce errores de clave", async () => {
    let calls = 0;
    const flakyClient: GeminiClientLike = {
      chats: {
        create() {
          return {
            async sendMessage() {
              calls++;
              if (calls === 1)
                throw Object.assign(new Error("Service unavailable"), { status: 503 });
              return { text: "Recuperado" };
            },
          };
        },
      },
    };

    const recovered = await geminiChatReply({
      question: "Hola",
      history: [],
      systemInstruction: "Brief",
      client: flakyClient,
      retryDelayMs: 1,
    });
    expect(recovered).toEqual({ ok: true, reply: "Recuperado" });
    expect(calls).toBe(2);

    const invalidKeyClient: GeminiClientLike = {
      chats: {
        create() {
          return {
            async sendMessage() {
              throw Object.assign(new Error("API_KEY_INVALID"), { status: 400 });
            },
          };
        },
      },
    };

    const err = await geminiChatReply({
      question: "Hola",
      history: [],
      systemInstruction: "Brief",
      client: invalidKeyClient,
      retryDelayMs: 1,
    });
    expect(err.ok).toBe(false);
    if (!err.ok) {
      expect(err.status).toBe(400);
      expect(err.message).toContain("Settings > Secrets");
    }
  });
});

describe("extractGeminiError", () => {
  it("mapea códigos 403, 429 y 404 adecuadamente", () => {
    expect(
      extractGeminiError(Object.assign(new Error("forbidden"), { status: 403 }), false).status,
    ).toBe(403);
    expect(
      extractGeminiError(Object.assign(new Error("quota"), { status: 429 }), true).status,
    ).toBe(429);
    expect(
      extractGeminiError(Object.assign(new Error("NOT_FOUND"), { status: 404 }), false).status,
    ).toBe(404);
  });
});
