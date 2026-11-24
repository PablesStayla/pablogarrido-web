import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AnalyticsDateRangePicker } from "./analytics-date-range";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("AnalyticsDateRangePicker", () => {
  it("renderiza campos Desde/Hasta, botón Aplicar y conteo de días sin botón de reinicio en rango estándar", () => {
    const html = renderToStaticMarkup(
      <AnalyticsDateRangePicker
        initialFrom="2026-10-24"
        initialTo="2026-11-22"
        maxDate="2026-11-22"
        isCustom={false}
      />,
    );

    expect(html).toContain("Desde");
    expect(html).toContain("Hasta");
    expect(html).toContain('value="2026-10-24"');
    expect(html).toContain('value="2026-11-22"');
    expect(html).toContain("Aplicar");
    expect(html).toContain("Ventana seleccionada: 30 días");
    expect(html).not.toContain("Últimos 30 días");
  });

  it("muestra acción de reinicio y singularización cuando el rango personalizado es de 1 día", () => {
    const html = renderToStaticMarkup(
      <AnalyticsDateRangePicker
        initialFrom="2026-11-15"
        initialTo="2026-11-15"
        maxDate="2026-11-22"
        isCustom
      />,
    );

    expect(html).toContain("Ventana seleccionada: 1 día");
    expect(html).toContain("Últimos 30 días");
  });

  it("muestra alerta accesible si recibe un rango invertido", () => {
    const html = renderToStaticMarkup(
      <AnalyticsDateRangePicker
        initialFrom="2026-11-22"
        initialTo="2026-11-01"
        maxDate="2026-11-22"
        isCustom
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("La fecha de inicio debe ser anterior o igual a la de término.");
  });
});
