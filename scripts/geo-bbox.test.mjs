import { describe, expect, it } from "vitest";
import { rangeOf, ringBbox } from "./geo-bbox.mjs";

describe("rangeOf", () => {
  it("devuelve el mínimo y el máximo, sin importar el orden", () => {
    expect(rangeOf([3, -1, 7, 2])).toEqual({ min: -1, max: 7 });
    expect(rangeOf([5])).toEqual({ min: 5, max: 5 });
  });

  it("una lista vacía da ±Infinity", () => {
    expect(rangeOf([])).toEqual({ min: Infinity, max: -Infinity });
  });

  it("ignora los valores no comparables (NaN)", () => {
    expect(rangeOf([Number.NaN, 4, Number.NaN, -2])).toEqual({ min: -2, max: 4 });
    expect(rangeOf([Number.NaN])).toEqual({ min: Infinity, max: -Infinity });
  });
});

describe("ringBbox", () => {
  it("calcula la caja de un anillo de [lon, lat]", () => {
    const anillo = [
      [-70, -30],
      [-68.5, -22],
      [-72.25, -41],
      [-70, -30],
    ];
    expect(ringBbox(anillo)).toEqual({ lonMin: -72.25, lonMax: -68.5, latMin: -41, latMax: -22 });
  });

  it("un punto da una caja degenerada y un anillo vacío da ±Infinity", () => {
    expect(ringBbox([[1, 2]])).toEqual({ lonMin: 1, lonMax: 1, latMin: 2, latMax: 2 });
    expect(ringBbox([])).toEqual({
      lonMin: Infinity,
      lonMax: -Infinity,
      latMin: Infinity,
      latMax: -Infinity,
    });
  });

  it("ignora NaN por eje, igual que antes de extraer la función", () => {
    expect(
      ringBbox([
        [Number.NaN, 5],
        [1, Number.NaN],
        [-3, 9],
      ]),
    ).toEqual({ lonMin: -3, lonMax: 1, latMin: 5, latMax: 9 });
  });

  it("conserva el orden de las propiedades y rechaza entradas que no son anillos", () => {
    expect(Object.keys(ringBbox([[0, 0]]))).toEqual(["lonMin", "lonMax", "latMin", "latMax"]);
    expect(() => ringBbox(null)).toThrow(TypeError);
    expect(() => ringBbox([null])).toThrow(TypeError);
  });
});
