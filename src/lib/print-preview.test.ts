import { describe, expect, it } from "vitest";
import {
  A4_PAGE_HEIGHT_MM,
  buildPrintPreviewHref,
  calculateA4PageBreaks,
  getPrintPreviewDocOption,
  isPrintPreviewEnabled,
  PRINT_PREVIEW_DOCS,
  resolvePrintPreviewDoc,
  resolvePrintPreviewGuides,
  resolvePrintPreviewSimulate,
} from "./print-preview";

describe("print-preview", () => {
  it("resuelve el documento solicitado o vuelve a cv ante valores desconocidos", () => {
    expect(resolvePrintPreviewDoc(undefined)).toBe("cv");
    expect(resolvePrintPreviewDoc("  ANALITICA-INDUSTRIAL ")).toBe("analitica-industrial");
    expect(resolvePrintPreviewDoc(["indicadores-mineros", "cv"])).toBe("indicadores-mineros");
    expect(resolvePrintPreviewDoc("cartografia-minera")).toBe("cartografia-minera");
    expect(resolvePrintPreviewDoc("inexistente")).toBe("cv");
  });

  it("expone opciones válidas para CV y los tres casos de estudio", () => {
    expect(PRINT_PREVIEW_DOCS).toHaveLength(4);
    expect(getPrintPreviewDocOption("analitica-industrial").sourcePath).toBe(
      "/casos/analitica-industrial",
    );
    expect(getPrintPreviewDocOption("cv").kind).toBe("cv");
  });

  it("activa simulación @media print por defecto y permite modo nativo", () => {
    expect(resolvePrintPreviewSimulate(undefined, undefined)).toBe(true);
    expect(resolvePrintPreviewSimulate("simulated", undefined)).toBe(true);
    expect(resolvePrintPreviewSimulate("raw", undefined)).toBe(false);
    expect(resolvePrintPreviewSimulate(undefined, "0")).toBe(false);
    expect(resolvePrintPreviewSimulate(undefined, "false")).toBe(false);
  });

  it("activa guías A4 cada 297mm por defecto y permite ocultarlas", () => {
    expect(A4_PAGE_HEIGHT_MM).toBe(297);
    expect(resolvePrintPreviewGuides(undefined)).toBe(true);
    expect(resolvePrintPreviewGuides("1")).toBe(true);
    expect(resolvePrintPreviewGuides("0")).toBe(false);
    expect(resolvePrintPreviewGuides("false")).toBe(false);
    expect(resolvePrintPreviewGuides(["off"])).toBe(false);
  });

  it("construye URLs de navegación limpias", () => {
    expect(buildPrintPreviewHref("cv")).toBe("/print-preview?doc=cv");
    expect(buildPrintPreviewHref("cartografia-minera", false)).toBe(
      "/print-preview?doc=cartografia-minera&mode=raw",
    );
    expect(buildPrintPreviewHref("analitica-industrial", true, false)).toBe(
      "/print-preview?doc=analitica-industrial&guides=0",
    );
  });

  it("calcula saltos A4 cada 297mm según la altura del documento", () => {
    const a4Px = 1122.52;
    expect(calculateA4PageBreaks(0, a4Px)).toEqual({ breaks: [], totalPages: 0 });
    expect(calculateA4PageBreaks(800, 0)).toEqual({ breaks: [], totalPages: 0 });
    expect(calculateA4PageBreaks(850, a4Px)).toEqual({ breaks: [1], totalPages: 1 });
    expect(calculateA4PageBreaks(1500, a4Px)).toEqual({ breaks: [1], totalPages: 2 });
    expect(calculateA4PageBreaks(2600, a4Px)).toEqual({ breaks: [1, 2], totalPages: 3 });
  });

  it("restringe la vista previa exclusivamente al entorno de desarrollo", () => {
    expect(isPrintPreviewEnabled("development")).toBe(true);
    expect(isPrintPreviewEnabled("production")).toBe(false);
    expect(isPrintPreviewEnabled("test")).toBe(false);
  });
});
