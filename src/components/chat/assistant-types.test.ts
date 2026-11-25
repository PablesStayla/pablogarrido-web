import { describe, expect, it } from "vitest";
import {
  formatSourceLabel,
  normalizeSource,
  parseSseEventBlock,
  sanitizeMsg,
  sanitizeRatings,
  sanitizeStored,
  sessionKeysFor,
  toAssistantMsg,
  toRequestHistory,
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

  it("arma el historial de la petición: últimos 7 turnos y respuestas recortadas", () => {
    const history = Array.from({ length: 12 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: i % 2 === 0 ? `pregunta ${i}` : "r".repeat(2000),
    }));
    const sent = toRequestHistory(history);
    expect(sent).toHaveLength(7);
    expect(sent.at(-1)).toEqual({ role: "assistant", content: "r".repeat(600) });
    expect(sent[0]).toEqual({ role: "assistant", content: "r".repeat(600) });
    expect(sent[1]).toEqual({ role: "user", content: "pregunta 6" });
    expect(toRequestHistory([{ role: "user", content: "hola" }])).toEqual([
      { role: "user", content: "hola" },
    ]);
  });

  it("corrige anclas antiguas ya ingeridas hacia secciones que existen", () => {
    expect(normalizeSource("/#quien-soy")).toBe("/#sobre-mi");
    expect(normalizeSource("/#experiencia")).toBe("/cv#experiencia");
    expect(normalizeSource("/#educacion")).toBe("/cv#formacion");
    expect(normalizeSource("/#certificaciones")).toBe("/cv#certificaciones");
    expect(normalizeSource("/#habilidades")).toBe("/cv#competencias");
    expect(normalizeSource("/mi-historia")).toBe("/#sobre-mi");
    expect(normalizeSource("/contacto")).toBe("/#contacto");
    expect(normalizeSource("/proyectos")).toBe("/proyectos");
    expect(formatSourceLabel("/#quien-soy", false)).toBe("Sobre mí");
  });

  it("formatea etiquetas legibles de fuentes y parsea bloques SSE", () => {
    expect(formatSourceLabel("/cv-pablo-garrido.pdf", false)).toBe("CV PDF");
    expect(
      formatSourceLabel("/proyectos/simulacion-metalurgica-flotacion-pourbaix#balance", false),
    ).toBe("Simulador · Balance de masa");
    expect(formatSourceLabel("/cursos/flotacion-practica", false)).toBe("Flotacion practica");
    // secciones de portada y CV con nombre legible, sin "#"
    expect(formatSourceLabel("/#contacto", false)).toBe("Contacto");
    expect(formatSourceLabel("/#sobre-mi", true)).toBe("About");
    expect(formatSourceLabel("/cv#experiencia", false)).toBe("CV · Experiencia");
    expect(formatSourceLabel("/cv#formacion", true)).toBe("CV · Education");
    expect(formatSourceLabel("/#seccion-nueva", false)).toBe("Seccion nueva");

    expect(parseSseEventBlock('event: delta\ndata: {"text":"Hola"}')).toEqual({
      event: "delta",
      data: { text: "Hola" },
    });
    expect(parseSseEventBlock("event: broken\ndata: {not-json")).toBeNull();
  });
});
