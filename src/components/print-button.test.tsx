import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { icons } from "./icons";
import { PrintButton, triggerBrowserPrint } from "./print-button";

describe("triggerBrowserPrint", () => {
  it("invoca window.print cuando está disponible y devuelve true", () => {
    const print = vi.fn();
    expect(triggerBrowserPrint({ print })).toBe(true);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("devuelve false sin lanzar si no existe print", () => {
    expect(triggerBrowserPrint(undefined)).toBe(false);
    expect(triggerBrowserPrint({})).toBe(false);
  });
});

describe("PrintButton", () => {
  it("renderiza el icono de impresora, etiqueta accesible y marca data-print-hide", () => {
    const html = renderToStaticMarkup(
      <PrintButton label="Imprimir CV" ariaLabel="Imprimir CV" className="test-btn" />,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('data-print-hide="true"');
    expect(html).toContain('aria-label="Imprimir CV"');
    expect(html).toContain("Imprimir CV");
    expect(html).toContain(icons.printer);
  });

  it("permite deshabilitar el botón cuando no hay resultados exportables", () => {
    const html = renderToStaticMarkup(
      <PrintButton label="Exportar PDF" ariaLabel="Exportar PDF" disabled={true} />,
    );
    expect(html).toContain("disabled");
    expect(html).toContain("Exportar PDF");
  });
});
