import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintDocumentShell } from "./print-document-chrome";

describe("PrintDocumentShell", () => {
  it("renderiza cabecera y pie de impresión con título y fecha actual sin mostrar contenido fuera de print", () => {
    const html = renderToStaticMarkup(
      <PrintDocumentShell
        meta={{
          eyebrow: "Currículum Vitae",
          title: "Currículum Vitae — Pablo Garrido",
          subtitle: "Pablo Garrido · Ingeniero Civil Metalúrgico",
        }}
        dateOverride={new Date("2026-11-16T15:30:00Z")}
      >
        <p>Contenido principal</p>
      </PrintDocumentShell>,
    );

    expect(html).toContain('class="print-sheet-head"');
    expect(html).toContain('class="print-sheet-foot"');
    expect(html).toContain('class="print-sheet-header"');
    expect(html).toContain('class="print-sheet-footer"');
    expect(html).toContain('class="print-sheet-footer-meta"');
    expect(html).toContain('class="print-sheet-page-preview"');
    expect(html).toContain("Currículum Vitae — Pablo Garrido");
    expect(html).toContain("Pablo Garrido · Ingeniero Civil Metalúrgico");
    expect(html).toContain('dateTime="2026-11-16"');
    expect(html).toContain("16 de noviembre de 2026");
    expect(html).toContain("Contenido principal");
  });

  it("define contadores CSS de página ('Página X de Y') en los estilos de impresión", () => {
    const css = readFileSync(resolve(process.cwd(), "src/styles/globals.css"), "utf8");

    expect(css).toContain("@bottom-right");
    expect(css).toContain('content: "Página " counter(page) " de " counter(pages);');
  });
});
