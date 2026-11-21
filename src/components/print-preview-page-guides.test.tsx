import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintPreviewPageGuides } from "./print-preview-page-guides";

describe("PrintPreviewPageGuides", () => {
  it("renderiza la capa oculta en impresión con sonda de 297mm cuando está habilitada", () => {
    const html = renderToStaticMarkup(<PrintPreviewPageGuides enabled={true} />);

    expect(html).toContain('data-print-hide="true"');
    expect(html).toContain('data-print-preview-page-guides="true"');
    expect(html).toContain('class="print-preview-a4-probe"');
    expect(html).toContain('aria-hidden="true"');
  });

  it("no renderiza nodos cuando las guías están deshabilitadas", () => {
    const html = renderToStaticMarkup(<PrintPreviewPageGuides enabled={false} />);

    expect(html).toBe("");
  });
});
