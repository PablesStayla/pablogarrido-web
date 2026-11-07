import { describe, expect, it } from "vitest";
import { buildCorpus } from "@/lib/assistant/corpus";

/**
 * Invariantes del corpus del asistente: coste cero de red/BD, determinista.
 * No fijar conteos exactos: el contenido del sitio cambia con legitimidad.
 * Lo que sí debe ser verdad siempre: estructura, unicidad, límites y
 * que el material no publicado no se cuele al índice.
 */
describe("corpus del asistente", () => {
  const chunks = buildCorpus();

  it("produce un corpus no trivial", () => {
    expect(chunks.length).toBeGreaterThanOrEqual(20);
  });

  it("cubre las fuentes principales del sitio", () => {
    const kinds = new Set(chunks.map((c) => c.kind));
    for (const kind of [
      "sitio",
      "sobre-mi",
      "experiencia",
      "educacion",
      "certificaciones",
      "habilidades",
      "proyecto",
      "cv",
      "contacto",
      "fundamentos",
    ]) {
      expect(kinds).toContain(kind);
    }
  });

  it("cada chunk es único por (kind, locator, title)", () => {
    const keys = chunks.map((c) => `${c.kind}|${c.locator}|${c.title}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("ningún chunk tiene cuerpo vacío ni excede el límite de 1500 caracteres", () => {
    for (const chunk of chunks) {
      expect(chunk.body.trim().length).toBeGreaterThan(0);
      expect(chunk.body.length).toBeLessThanOrEqual(1500);
    }
    for (const chunk of chunks) {
      expect(chunk.locator.startsWith("/")).toBe(true);
    }
  });

  it("incluye el curso publicado y excluye todo borrador", () => {
    const courseChunks = chunks.filter((c) => c.kind === "curso");
    // Semilla publicada actual: «fundamentos-de-flotacion».
    expect(courseChunks.length).toBeGreaterThanOrEqual(1);
    for (const chunk of courseChunks) {
      expect(chunk.locator).not.toMatch(/borrador/i);
    }
  });

  it("el corpus menciona el CV y el correo de contacto", () => {
    const joined = chunks.map((c) => c.body).join("\n");
    expect(joined).toMatch(/pablo/i);
    expect(joined).toMatch(/pabloegarridom@gmail\.com/i);
  });
});
