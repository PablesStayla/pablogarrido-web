import { describe, expect, it } from "vitest";
import {
  formatSourceLabel,
  parseSseEventBlock,
  sanitizeMsg,
  sanitizeRatings,
  sanitizeStored,
  sessionKeysFor,
  toAssistantMsg,
} from "@/components/chat/assistant-types";

describe("assistant-types", () => {
  it("normaliza respuestas válidas del servidor y recorta fuentes", () => {
    const msg = toAssistantMsg(
      {
        reply: "Respuesta técnica",
        mode: "llm",
        sources: ["a", "b", "c", "d", "e", "f"],
        followUps: ["¿Uno?", "¿Dos?", "¿Tres?", "¿Cuatro?"],
      },
      "fallback",
      7,
    );
    expect(msg).toEqual({
      id: 7,
      role: "assistant",
      content: "Respuesta técnica",
      mode: "llm",
      sources: ["a", "b", "c", "d", "e"],
      followUps: ["¿Uno?", "¿Dos?", "¿Tres?"],
    });
  });

  it("usa fallback y omite modos desconocidos", () => {
    const msg = toAssistantMsg({ mode: "unknown" }, "Error temporal", 2);
    expect(msg).toEqual({ id: 2, role: "assistant", content: "Error temporal" });
  });

  it("descarta mensajes malformados o vacíos al restaurar sesión", () => {
    expect(sanitizeMsg(null)).toBeNull();
    expect(sanitizeMsg({ role: "system", content: "hola" })).toBeNull();
    expect(sanitizeMsg({ role: "user", content: "   " })).toBeNull();

    const stored = sanitizeStored([
      { id: 1, role: "user", content: "Hola" },
      { role: "invalid", content: "bad" },
      { id: 2, role: "assistant", content: "Bien", mode: "retrieval", sources: ["cv"] },
    ]);
    expect(stored).toHaveLength(2);
    expect(stored[1]?.mode).toBe("retrieval");
  });

  it("filtra calificaciones corruptas desde sessionStorage", () => {
    expect(sanitizeRatings(null)).toEqual({});
    expect(sanitizeRatings(["up"])).toEqual({});
    expect(sanitizeRatings({ "1": "up", "2": "down", bad: "up", "3": "neutral" })).toEqual({
      1: "up",
      2: "down",
    });
  });

  it("genera claves de sesión por idioma para persistir entre rutas", () => {
    expect(sessionKeysFor(false)).toEqual({
      storageKey: "pegm:assistant:es",
      ratingsKey: "pegm:assistant-ratings:es",
    });
    expect(sessionKeysFor(true)).toEqual({
      storageKey: "pegm:assistant:en",
      ratingsKey: "pegm:assistant-ratings:en",
    });
  });

  it("formatea etiquetas legibles de fuentes y parsea bloques SSE", () => {
    expect(formatSourceLabel("/cv-pablo-garrido.pdf", false)).toBe("CV PDF");
    expect(
      formatSourceLabel("/proyectos/simulacion-metalurgica-flotacion-pourbaix#balance", false),
    ).toBe("Simulador · #balance");
    expect(formatSourceLabel("/cursos/flotacion-practica", false)).toBe("Flotacion practica");

    expect(parseSseEventBlock('event: delta\ndata: {"text":"Hola"}')).toEqual({
      event: "delta",
      data: { text: "Hola" },
    });
    expect(parseSseEventBlock("event: broken\ndata: {not-json")).toBeNull();
  });
});
