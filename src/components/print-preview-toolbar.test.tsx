import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintPreviewToolbar } from "./print-preview-toolbar";

describe("PrintPreviewToolbar", () => {
  it("renderiza enlaces para CV y casos, marca el documento activo y se oculta al imprimir", () => {
    const html = renderToStaticMarkup(
      <PrintPreviewToolbar docId="analitica-industrial" simulatePrint={true} />,
    );

    expect(html).toContain('data-print-hide="true"');
    expect(html).toContain("Print Preview · DEV");
    expect(html).toContain("/print-preview?doc=cv");
    expect(html).toContain("/print-preview?doc=analitica-industrial");
    expect(html).toContain("/print-preview?doc=indicadores-mineros");
    expect(html).toContain("/print-preview?doc=cartografia-minera");
    expect(html).toContain("/print-preview?doc=analitica-industrial&amp;mode=raw");
    expect(html).toContain("/print-preview?doc=analitica-industrial&amp;guides=0");
    expect(html).toContain("Guías A4 · 297mm");
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain("window.print");
  });
});
