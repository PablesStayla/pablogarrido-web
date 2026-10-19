import { describe, expect, it } from "vitest";
import { renderCourseMarkdown } from "./markdown";

describe("renderCourseMarkdown", () => {
  it("texto simple se envuelve en un párrafo", () => {
    expect(renderCourseMarkdown("Hola mundo")).toBe("<p>Hola mundo</p>");
  });

  it("múltiples párrafos separados por doble salto de línea generan varios <p>", () => {
    expect(renderCourseMarkdown("Primero.\n\nSegundo.")).toBe("<p>Primero.</p><p>Segundo.</p>");
  });

  it("escapa HTML: <script> se convierte en entidades", () => {
    expect(renderCourseMarkdown("<script>alert('x')</script>")).toBe(
      "<p>&lt;script&gt;alert('x')&lt;/script&gt;</p>",
    );
  });

  it("escapa & antes que < para evitar doble escape", () => {
    expect(renderCourseMarkdown("a & b < c")).toBe("<p>a &amp; b &lt; c</p>");
  });

  it("string vacía no rompe: devuelve un párrafo vacío", () => {
    expect(renderCourseMarkdown("")).toBe("<p></p>");
  });
});
