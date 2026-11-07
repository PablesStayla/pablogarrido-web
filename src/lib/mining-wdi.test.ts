import { describe, expect, it } from "vitest";
import {
  annualChanges,
  movingAverageBacktest,
  parseWorldBankData,
  trailingAverage,
} from "./mining-wdi";

const yearly = [
  { year: 2018, percentage: 41 },
  { year: 2019, percentage: 42 },
  { year: 2020, percentage: 43 },
  { year: 2021, percentage: 44 },
  { year: 2022, percentage: 45 },
  { year: 2023, percentage: 46 },
  { year: 2024, percentage: 47 },
];

describe("World Bank: parseo y calidad de la fuente externa", () => {
  it("rechaza respuestas inesperadas en vez de inventar observaciones", () => {
    expect(() => parseWorldBankData({ invalid: true })).toThrow("Formato");
    expect(() => parseWorldBankData([{}])).toThrow("Formato");
  });

  it("descarta valores faltantes e inválidos, ordena y no imputa", () => {
    const json = [
      { page: 1, pages: 1, total: 5 },
      [
        { date: "2024", value: 53.125 },
        { date: "2023", value: null },
        { date: "2022", value: 51.5 },
        { date: "2020", value: -1 },
        { date: "2021", value: 102 },
        { date: "1980", value: 50 },
      ],
    ];
    expect(parseWorldBankData(json)).toEqual([
      { year: 2022, percentage: 51.5 },
      { year: 2024, percentage: 53.125 },
    ]);
  });

  it("calcula cambio interanual solo si existe el año consecutivo", () => {
    expect(
      annualChanges([
        { year: 2021, percentage: 50 },
        { year: 2023, percentage: 52 },
        { year: 2024, percentage: 51 },
      ]),
    ).toEqual([
      { year: 2021, percentage: 50, changePp: null },
      { year: 2023, percentage: 52, changePp: null },
      { year: 2024, percentage: 51, changePp: -1 },
    ]);
  });

  it("no calcula promedio móvil de años discontinuos", () => {
    expect(
      trailingAverage(
        [
          { year: 2020, percentage: 40 },
          { year: 2022, percentage: 45 },
          { year: 2023, percentage: 50 },
        ],
        2,
      ),
    ).toBeNull();
  });

  it("evaluación temporal: no utiliza el valor del año evaluado", () => {
    const backtest = movingAverageBacktest(yearly);
    expect(backtest).not.toBeNull();
    expect(backtest?.evaluatedYears).toEqual([2021, 2022, 2023, 2024]);
    expect(backtest?.meanAbsoluteErrorPp).toBeCloseTo(2, 10);
    expect(backtest?.naiveErrorPp).toBeCloseTo(1, 10);
    expect(backtest?.indicativeEstimate).toBeCloseTo(46, 10);
    expect(backtest?.nextYear).toBe(2025);
  });
});
