import { describe, expect, it } from "vitest";
import { seedCourses } from "./content";
import { markdownExcerpt, renderCourseMarkdown, withoutLeadingTitle } from "./markdown";

describe("withoutLeadingTitle", () => {
  it("quita el # inicial que repite el título del curso (sin distinguir mayúsculas)", () => {
    expect(
      withoutLeadingTitle("# Fundamentos de Flotación\n\nTexto.", "Fundamentos de flotación"),
    ).toBe("\nTexto.");
  });

  it("conserva un título inicial distinto", () => {
    expect(withoutLeadingTitle("# Temario\n\nTexto.", "Fundamentos")).toBe("# Temario\n\nTexto.");
  });

  it("conserva el Markdown que no empieza con título, o con ## ", () => {
    expect(withoutLeadingTitle("Texto.", "Texto.")).toBe("Texto.");
    expect(withoutLeadingTitle("## Curso\nTexto", "Curso")).toBe("## Curso\nTexto");
  });

  it("si el título es todo el contenido, queda vacío", () => {
    expect(withoutLeadingTitle("# Curso", "Curso")).toBe("");
  });
});

describe("markdownExcerpt", () => {
  it("toma el primer párrafo y quita el formato en línea", () => {
    expect(markdownExcerpt("# Título\n\nUna **plantilla** útil.\n\nOtro párrafo.")).toBe(
      "Una plantilla útil.",
    );
  });

  it("salta listas iniciales y recorta con elipsis", () => {
    expect(markdownExcerpt("- paso uno\n- paso dos\n\nTexto final", 5)).toBe("Texto…");
  });

  it("devuelve cadena vacía si no hay párrafo", () => {
    expect(markdownExcerpt("# Solo título")).toBe("");
  });
});

describe("renderCourseMarkdown", () => {
  it("texto simple se envuelve en un párrafo", () => {
    expect(renderCourseMarkdown("Hola mundo")).toBe("<p>Hola mundo</p>");
  });

  it("múltiples párrafos separados por doble salto de línea generan varios <p>", () => {
    expect(renderCourseMarkdown("Primero.\n\nSegundo.")).toBe("<p>Primero.</p><p>Segundo.</p>");
  });

  it("líneas seguidas forman un solo párrafo", () => {
    expect(renderCourseMarkdown("Una línea\notra línea")).toBe("<p>Una línea otra línea</p>");
  });

  it("escapa HTML: <script> se convierte en entidades", () => {
    expect(renderCourseMarkdown("<script>alert('x')</script>")).toBe(
      "<p>&lt;script&gt;alert('x')&lt;/script&gt;</p>",
    );
  });

  it("escapa & antes que < para evitar doble escape", () => {
    expect(renderCourseMarkdown("a & b < c")).toBe("<p>a &amp; b &lt; c</p>");
  });

  it("string vacía no genera HTML", () => {
    expect(renderCourseMarkdown("")).toBe("");
  });

  it("los títulos bajan un nivel: la página ya tiene su <h1>", () => {
    expect(renderCourseMarkdown("# Uno\n\n## Dos\n\n### Tres")).toBe(
      "<h2>Uno</h2><h3>Dos</h3><h4>Tres</h4>",
    );
  });

  it("un título pegado a un párrafo los separa igual", () => {
    expect(renderCourseMarkdown("# Temario\nTexto.")).toBe("<h2>Temario</h2><p>Texto.</p>");
  });

  it("negrita y cursiva en línea", () => {
    expect(renderCourseMarkdown("La **química** y la *cinética*.")).toBe(
      "<p>La <strong>química</strong> y la <em>cinética</em>.</p>",
    );
  });

  it("el formato en línea no permite inyectar HTML", () => {
    expect(renderCourseMarkdown('**<img src=x onerror="a">**')).toBe(
      "<p><strong>&lt;img src=x onerror=&quot;a&quot;&gt;</strong></p>",
    );
  });

  it("un asterisco suelto no abre cursiva", () => {
    expect(renderCourseMarkdown("2 * 3 = 6")).toBe("<p>2 * 3 = 6</p>");
  });

  it("listas con viñetas y numeradas", () => {
    expect(renderCourseMarkdown("- pH\n* aireación\n\n1. Moler\n2. Flotar")).toBe(
      "<ul><li>pH</li><li>aireación</li></ul><ol><li>Moler</li><li>Flotar</li></ol>",
    );
  });

  it("cambiar de tipo de lista cierra la anterior", () => {
    expect(renderCourseMarkdown("- a\n1. b")).toBe("<ul><li>a</li></ul><ol><li>b</li></ol>");
  });

  it("acepta saltos de línea CRLF", () => {
    expect(renderCourseMarkdown("# T\r\n\r\nTexto")).toBe("<h2>T</h2><p>Texto</p>");
  });

  it("la ficha sembrada no deja sintaxis Markdown a la vista", () => {
    const html = renderCourseMarkdown(seedCourses[0].landingMd);
    expect(html).not.toMatch(/\*\*|^#|<p>#/);
    expect(html).toContain("<strong>química de superficies</strong>");
  });
});
