import { afterEach, describe, expect, it, vi } from "vitest";
import {
  drainSseBuffer,
  fetchAndStreamReply,
  makeErrorBubble,
  readSseResponse,
  type StreamParams,
  upsertBubble,
} from "./assistant-stream";
import type { AssistantMsg } from "./assistant-types";

const bloque = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}`;

function callbacks() {
  return { onMeta: vi.fn(), onDelta: vi.fn() };
}

/** Respuesta SSE troceada: cada elemento es un fragmento de red distinto. */
function sseResponse(chunks: string[], headers: Record<string, string> = {}): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "text/event-stream", ...headers },
  });
}

/** Estado de mensajes simulado: aplica los actualizadores igual que useState. */
function fakeMessages() {
  let current: AssistantMsg[] = [];
  const setMessages = (next: AssistantMsg[] | ((prev: AssistantMsg[]) => AssistantMsg[])) => {
    current = typeof next === "function" ? next(current) : next;
  };
  return { setMessages, get: () => current };
}

function paramsFor(setMessages: StreamParams["setMessages"], signal?: AbortSignal): StreamParams {
  return {
    locale: "es",
    page: "/",
    history: [{ id: 1, role: "user", content: "hola" }],
    question: "hola",
    replyId: 2,
    fallback: "sin respuesta",
    rateLimitedMsg: "demasiadas consultas",
    signal: signal ?? new AbortController().signal,
    setMessages,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("drainSseBuffer", () => {
  it("despacha los bloques completos y devuelve el resto sin terminar", () => {
    const cb = callbacks();
    const resto = drainSseBuffer(
      `${bloque("meta", { mode: "llm" })}\n\n${bloque("delta", { text: "Ho" })}\n\nevent: delta\nda`,
      cb,
    );
    expect(cb.onMeta).toHaveBeenCalledWith({ mode: "llm" });
    expect(cb.onDelta).toHaveBeenCalledWith("Ho");
    expect(resto).toBe("event: delta\nda");
  });

  it("ignora bloques inválidos y deltas sin texto", () => {
    const cb = callbacks();
    drainSseBuffer(
      `basura sin data\n\n${bloque("delta", { text: 5 })}\n\n${bloque("otro", { x: 1 })}\n\n`,
      cb,
    );
    expect(cb.onMeta).not.toHaveBeenCalled();
    expect(cb.onDelta).not.toHaveBeenCalled();
  });
});

describe("readSseResponse", () => {
  it("reensambla bloques partidos entre fragmentos y procesa el último sin salto final", async () => {
    const cb = callbacks();
    const completo = `${bloque("meta", { sources: ["/cv"] })}\n\n${bloque("delta", { text: "Hola" })}`;
    await readSseResponse(sseResponse([completo.slice(0, 30), completo.slice(30)]), cb);
    expect(cb.onMeta).toHaveBeenCalledWith({ sources: ["/cv"] });
    expect(cb.onDelta).toHaveBeenCalledWith("Hola");
  });

  it("no hace nada cuando la respuesta no tiene cuerpo", async () => {
    const cb = callbacks();
    await readSseResponse(new Response(null), cb);
    expect(cb.onDelta).not.toHaveBeenCalled();
  });
});

describe("upsertBubble y makeErrorBubble", () => {
  it("agrega una burbuja nueva y reemplaza la existente con el mismo id", () => {
    const state = fakeMessages();
    upsertBubble(state.setMessages, { id: 2, role: "assistant", content: "a" });
    upsertBubble(state.setMessages, { id: 3, role: "assistant", content: "b" });
    upsertBubble(state.setMessages, { id: 2, role: "assistant", content: "a2" });
    expect(state.get().map((m) => `${m.id}:${m.content}`)).toEqual(["2:a2", "3:b"]);
  });

  it("construye una burbuja de error con el texto para reintentar", () => {
    expect(makeErrorBubble(9, "falló", "network", "pregunta")).toEqual({
      id: 9,
      role: "assistant",
      content: "falló",
      errorKind: "network",
      retryText: "pregunta",
    });
  });
});

describe("fetchAndStreamReply", () => {
  it("acumula los deltas SSE en una única burbuja con sus metadatos", async () => {
    const respuesta = sseResponse([
      `${bloque("meta", { mode: "llm", sources: ["/cv"], followUps: ["¿Más?"] })}\n\n`,
      `${bloque("delta", { text: "Hola " })}\n\n${bloque("delta", { text: "mundo" })}\n\n`,
    ]);
    const fetchMock = vi.fn().mockResolvedValue(respuesta);
    vi.stubGlobal("fetch", fetchMock);
    const state = fakeMessages();

    await fetchAndStreamReply(paramsFor(state.setMessages));

    expect(state.get()).toEqual([
      expect.objectContaining({
        id: 2,
        content: "Hola mundo",
        mode: "llm",
        sources: ["/cv"],
        followUps: ["¿Más?"],
      }),
    ]);
    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(cuerpo).toMatchObject({ locale: "es", page: "/", stream: true });
  });

  it("muestra el aviso de límite cuando el servidor responde 429", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 429 })));
    const state = fakeMessages();
    await fetchAndStreamReply(paramsFor(state.setMessages));
    expect(state.get()[0]).toMatchObject({
      content: "demasiadas consultas",
      errorKind: "rate_limit",
      retryText: "hola",
    });
  });

  it("acepta una respuesta JSON no transmitida", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ reply: "Respuesta directa", mode: "retrieval" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const state = fakeMessages();
    await fetchAndStreamReply(paramsFor(state.setMessages));
    expect(state.get()[0]).toMatchObject({ content: "Respuesta directa", mode: "retrieval" });
  });

  it("usa el texto de respaldo cuando el flujo termina sin contenido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse([])));
    const state = fakeMessages();
    await fetchAndStreamReply(paramsFor(state.setMessages));
    expect(state.get()[0]).toMatchObject({ content: "sin respuesta", errorKind: "network" });
  });

  it("convierte un fallo de red o un estado no OK en burbuja de error", async () => {
    const state = fakeMessages();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    await fetchAndStreamReply(paramsFor(state.setMessages));
    expect(state.get()[0]).toMatchObject({ errorKind: "network", content: "sin respuesta" });

    const otro = fakeMessages();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await fetchAndStreamReply(paramsFor(otro.setMessages));
    expect(otro.get()[0]).toMatchObject({ errorKind: "network" });
  });

  it("no muestra error cuando el usuario cancela la petición", async () => {
    const abort = new DOMException("cancelado", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));
    const state = fakeMessages();
    await fetchAndStreamReply(paramsFor(state.setMessages));
    expect(state.get()).toEqual([]);
  });
});
