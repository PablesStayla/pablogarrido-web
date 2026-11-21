import { describe, expect, it } from "vitest";
import {
  calcularCampanas,
  calcularCanales,
  calcularFunnel,
  calcularVitals,
  completarDiario,
  FUNNEL_LABELS,
  primeraSesion,
  promedioSegundos,
  tasa,
  VITALS,
} from "./aggregate";

describe("completarDiario", () => {
  it("rellena con ceros los días sin eventos y conserva el orden", () => {
    const salida = completarDiario(
      ["2026-11-10", "2026-11-11", "2026-11-12"],
      [{ day: "2026-11-11", views: 4, visitors: 2, sessions: 3 }],
    );
    expect(salida).toEqual([
      { label: "2026-11-10", views: 0, visitors: 0, sessions: 0 },
      { label: "2026-11-11", views: 4, visitors: 2, sessions: 3 },
      { label: "2026-11-12", views: 0, visitors: 0, sessions: 0 },
    ]);
  });

  it("ignora filas cuyo día queda fuera de la ventana", () => {
    const salida = completarDiario(
      ["2026-11-13"],
      [{ day: "2026-01-01", views: 9, visitors: 9, sessions: 9 }],
    );
    expect(salida).toEqual([{ label: "2026-11-13", views: 0, visitors: 0, sessions: 0 }]);
  });
});

describe("calcularVitals", () => {
  it("calcula el p75 por métrica y deja null cuando no hay muestras", () => {
    const salida = calcularVitals([
      { label: "LCP", value: 1000 },
      { label: "LCP", value: 2000 },
      { label: "LCP", value: 3000 },
      { label: "LCP", value: 4000 },
      { label: "CLS", value: 0.1 },
    ]);
    expect(salida.map((vital) => vital.label)).toEqual(VITALS);
    expect(salida.find((vital) => vital.label === "LCP")).toEqual({
      label: "LCP",
      samples: 4,
      p75: 3000,
    });
    expect(salida.find((vital) => vital.label === "INP")).toEqual({
      label: "INP",
      samples: 0,
      p75: null,
    });
  });
});

describe("tasa", () => {
  it("expresa el porcentaje y evita dividir por cero", () => {
    expect(tasa(1, 4)).toBe(25);
    expect(tasa(0, 4)).toBe(0);
    expect(tasa(3, 0)).toBeNull();
  });
});

describe("calcularCampanas", () => {
  it("cruza vistas y sesiones con las conversiones por campaña", () => {
    const salida = calcularCampanas(
      [
        { label: "reclutador-a", value: 10, sessions: 4 },
        { label: "reclutador-b", value: 6, sessions: 0 },
        { label: "sin-conversion", value: 2, sessions: 2 },
      ],
      [{ label: "reclutador-a", conversions: 2 }],
    );
    expect(salida).toEqual([
      { label: "reclutador-a", value: 10, sessions: 4, conversions: 2, rate: 50 },
      { label: "reclutador-b", value: 6, sessions: 0, conversions: 0, rate: null },
      { label: "sin-conversion", value: 2, sessions: 2, conversions: 0, rate: 0 },
    ]);
  });
});

describe("calcularCanales", () => {
  it("agrupa procedencias del mismo canal y ordena por vistas", () => {
    const salida = calcularCanales([
      { source: "linkedin.com", value: 3, sessions: 1 },
      { source: "www.google.com", value: 4, sessions: 2 },
      { source: "linkedin.com", value: 2, sessions: 1 },
      { source: "github.com", value: 1, sessions: 1 },
      { source: "Directo", value: 1, sessions: 1 },
    ]);
    expect(salida[0]).toEqual({ label: "LinkedIn", value: 5, sessions: 2 });
    expect(salida[1]).toEqual({ label: "Buscadores", value: 4, sessions: 2 });
    expect(salida.slice(2)).toEqual(
      expect.arrayContaining([
        { label: "Redes sociales", value: 1, sessions: 1 },
        { label: "Directo", value: 1, sessions: 1 },
      ]),
    );
  });
});

describe("calcularFunnel", () => {
  it("usa las sesiones totales como denominador de cada paso", () => {
    const funnel = calcularFunnel([10, 5, 2, 1]);
    expect(funnel.map((paso) => paso.label)).toEqual(FUNNEL_LABELS);
    expect(funnel.map((paso) => paso.sessions)).toEqual([10, 5, 2, 1]);
    expect(funnel[0].pctOfFirst).toBe(100);
    expect(funnel[1].pctOfFirst).toBeCloseTo(50, 10);
    expect(funnel[2].pctOfFirst).toBeCloseTo(20, 10);
    expect(funnel[3].pctOfFirst).toBeCloseTo(10, 10);
  });

  it("sin sesiones deja los porcentajes en null", () => {
    expect(calcularFunnel([0, 0, 0, 0]).every((paso) => paso.pctOfFirst === null)).toBe(true);
  });

  it("completa pasos ausentes con cero", () => {
    expect(calcularFunnel([3]).map((paso) => paso.sessions)).toEqual([3, 0, 0, 0]);
  });
});

describe("primeraSesion y promedioSegundos", () => {
  it("extrae el primer agregado o cero si no hay filas", () => {
    expect(primeraSesion([])).toBe(0);
    expect(primeraSesion([{ value: 7 }])).toBe(7);
  });

  it("promedia segundos activos y devuelve null sin vistas", () => {
    expect(promedioSegundos(120, 4)).toBe(30);
    expect(promedioSegundos(0, 0)).toBeNull();
  });
});
