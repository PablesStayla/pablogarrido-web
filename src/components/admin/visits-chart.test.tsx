import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisitsChart } from "./visits-chart";

const sample = [
  { label: "2026-10-28", views: 0, visitors: 0 },
  { label: "2026-10-29", views: 12, visitors: 9 },
  { label: "2026-10-30", views: 30, visitors: 21 },
  { label: "2026-10-31", views: 18, visitors: 14 },
  { label: "2026-11-01", views: 44, visitors: 30 },
];

describe("VisitsChart", () => {
  it("renderiza la serie con accesibilidad y leyenda", () => {
    const html = renderToStaticMarkup(<VisitsChart daily={sample} />);
    expect(html).toContain('role="img"');
    expect(html).toContain("Evolución diaria de visitas");
    expect(html).toContain("Páginas vistas");
    expect(html).toContain("Visitantes únicos");
    // Dos polilíneas/paths de datos + una zona de relleno
    expect(html).toContain("var(--color-accent)");
    // Título con el total de vistas (suma 104)
    expect(html).toContain("104");
  });

  it("tolera una serie vacía sin romper (estado sin visitas)", () => {
    const html = renderToStaticMarkup(<VisitsChart daily={[]} />);
    expect(html).toContain("sin páginas vistas");
  });

  it("omite los puntos cuando el período supera 31 días", () => {
    const base = Date.UTC(2026, 7, 3); // 2026-08-03
    const ninety = Array.from({ length: 90 }, (_, index) => ({
      label: new Date(base + index * 86400000).toISOString().slice(0, 10),
      views: index,
      visitors: Math.floor(index / 2),
    }));
    const html = renderToStaticMarkup(<VisitsChart daily={ninety} />);
    expect(html).not.toContain("<circle");
  });
});
