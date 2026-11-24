import { describe, expect, it } from "vitest";
import { isSafeInternalPath, parseInline, splitBlocks } from "@/components/chat/markdown-lite";

describe("parseInline", () => {
  it("tokeniza negrita, cursiva, código y enlaces http(s)", () => {
    const tokens = parseInline(
      "**negrita** y *italic* con `code` y [CV](https://example.com/cv.pdf)",
    );
    expect(tokens.map((t) => t.kind)).toEqual([
      "bold",
      "text",
      "italic",
      "text",
      "code",
      "text",
      "link",
    ]);
    const link = tokens.find((t) => t.kind === "link");
    expect(link && "href" in link && link.href).toBe("https://example.com/cv.pdf");
  });

  it("acepta rutas internas seguras (/...) y bloquea protocol-relative (//)", () => {
    const internal = parseInline(
      "Ver [Cursos](/cursos), **[Flotación](/cursos/flotacion)** y [PDF](/cv-pablo-garrido.pdf)",
    );
    const links = internal.filter((t) => t.kind === "link");
    expect(links).toHaveLength(3);
    expect(isSafeInternalPath("/proyectos/simulacion-metalurgica-flotacion-pourbaix#balance")).toBe(
      true,
    );
    expect(isSafeInternalPath("//evil.com/phish")).toBe(false);
    expect(parseInline("[malo](//evil.com)")[0]).toMatchObject({ kind: "text" });
    expect(parseInline("[data](data:text/html,hi)")[0]).toMatchObject({ kind: "text" });
  });

  it("descarta enlaces que no son http(s)", () => {
    expect(parseInline("[click](javascript:alert(1))")[0]).toMatchObject({ kind: "text" });
    expect(parseInline("[x](ftp://files)")[0]).toMatchObject({ kind: "text" });
  });

  it("texto sin marcas devuelve un único token", () => {
    expect(parseInline("hola mundo")).toEqual([{ kind: "text", text: "hola mundo" }]);
  });
});

describe("splitBlocks", () => {
  it("extrae bloques de código con lenguaje y sin él", () => {
    const withLang = splitBlocks("antes\n```ts\nconst x = 1;\n```\ndespués");
    expect(withLang[0]).toEqual({ kind: "paragraph", lines: ["antes"] });
    expect(withLang[1]).toEqual({ kind: "code", code: "const x = 1;" });
    expect(withLang[2]).toEqual({ kind: "paragraph", lines: ["después"] });
    const withoutLang = splitBlocks("```\npuro texto\n```")[0];
    expect(withoutLang).toEqual({ kind: "code", code: "puro texto" });
  });

  it("agrupa listas con guion y ordenadas con dígitos", () => {
    const list = splitBlocks("- uno\n- dos\nluego\n1. a\n2) b");
    expect(list[0]).toEqual({ kind: "list", ordered: false, items: ["uno", "dos"] });
    expect(list[1]).toEqual({ kind: "paragraph", lines: ["luego"] });
    expect(list[2]).toEqual({ kind: "list", ordered: true, items: ["a", "b"] });
  });

  it("reconoce # como heading y corta párrafos en blanco", () => {
    const blocks = splitBlocks("# Título\n\ntexto");
    expect(blocks[0]).toEqual({ kind: "heading", text: "Título" });
    expect(blocks[1]).toEqual({ kind: "paragraph", lines: ["texto"] });
  });
});
