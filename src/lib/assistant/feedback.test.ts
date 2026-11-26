import { describe, expect, it } from "vitest";
import { feedbackContext, feedbackSchema } from "@/lib/assistant/feedback";

describe("feedbackSchema", () => {
  it("acepta un 👍 mínimo válido", () => {
    const parsed = feedbackSchema.safeParse({ rating: "up" });
    expect(parsed.success).toBe(true);
  });

  it("acepta el payload completo típico", () => {
    const parsed = feedbackSchema.parse({
      rating: "down",
      mode: "llm",
      sources: ["/proyectos", "/cv"],
      locale: "es",
      page: "/proyectos#mojabilidad",
    });
    expect(parsed.mode).toBe("llm");
    expect(parsed.sources).toHaveLength(2);
  });

  it("rechaza rating fuera del catálogo", () => {
    expect(feedbackSchema.safeParse({ rating: "neutral" }).success).toBe(false);
  });

  it("rechaza más de 8 fuentes y rutas agenas", () => {
    expect(feedbackSchema.safeParse({ rating: "up", sources: Array(9).fill("/x") }).success).toBe(
      false,
    );
    expect(feedbackSchema.safeParse({ rating: "up", page: "https://evil.tld" }).success).toBe(
      false,
    );
    expect(feedbackSchema.safeParse({ rating: "up", page: "/ok-page" }).success).toBe(true);
  });

  it("rechaza URLs, protocolos y texto libre en sources", () => {
    expect(feedbackSchema.safeParse({ rating: "up", page: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(feedbackSchema.safeParse({ rating: "up", sources: ["x".repeat(121)] }).success).toBe(
      false,
    );
  });
});

describe("feedbackContext", () => {
  it("serializa acotado y sin fugas de contenido", () => {
    const ctx = feedbackContext({ rating: "down", sources: ["/a", "/b"] });
    expect(ctx).toEqual({
      rating: "down",
      mode: "unknown",
      sources: "/a, /b",
      locale: "unknown",
      page: "/",
    });
  });
});

describe("feedbackContext: valores por defecto (fija el comportamiento)", () => {
  it("rellena lo ausente o nulo y une las fuentes", () => {
    const defaults = { mode: "unknown", sources: "", locale: "unknown", page: "/" };
    expect(feedbackContext({ rating: "down" })).toEqual({ rating: "down", ...defaults });
    expect(
      feedbackContext({ rating: "up", mode: null, sources: null, locale: null, page: null }),
    ).toEqual({ rating: "up", ...defaults });
    expect(
      feedbackContext({
        rating: "up",
        mode: "llm",
        sources: ["/a", "/b"],
        locale: "en",
        page: "/cv",
      }),
    ).toEqual({ rating: "up", mode: "llm", sources: "/a, /b", locale: "en", page: "/cv" });
  });
});
