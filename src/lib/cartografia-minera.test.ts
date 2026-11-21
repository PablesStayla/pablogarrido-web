import { describe, expect, it } from "vitest";
import {
  CHILE_FEATURE,
  filterYacimientos,
  formatCoordinates,
  roundSvgCoord,
  YACIMIENTOS,
} from "./cartografia-minera";

describe("Cartografía minera: integrity de la capa de yacimientos", () => {
  it("contiene faenas con identificadores únicos", () => {
    expect(YACIMIENTOS.length).toBeGreaterThanOrEqual(14);
    expect(new Set(YACIMIENTOS.map((item) => item.id)).size).toBe(YACIMIENTOS.length);
  });

  it("todas las coordenadas caen dentro de la ventana continental de Chile", () => {
    for (const item of YACIMIENTOS) {
      expect(item.lat, item.id).toBeGreaterThanOrEqual(-56);
      expect(item.lat, item.id).toBeLessThanOrEqual(-17);
      expect(item.lon, item.id).toBeGreaterThanOrEqual(-75.6);
      expect(item.lon, item.id).toBeLessThanOrEqual(-66);
    }
  });

  it("cada faena declara región, commodity, método y clase de operador válidos", () => {
    for (const item of YACIMIENTOS) {
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(item.region.trim().length).toBeGreaterThan(0);
      expect(item.commodity).toMatch(/^Cu(-Mo|-Au)?$/);
      expect(item.method.trim().length).toBeGreaterThan(0);
      expect(["Codelco", "Privada"]).toContain(item.operator);
    }
  });

  it("incluye al menos una faena de Codelco y una privada", () => {
    expect(YACIMIENTOS.some((item) => item.operator === "Codelco")).toBe(true);
    expect(YACIMIENTOS.some((item) => item.operator === "Privada")).toBe(true);
  });
});

describe("Cartografía minera: geometría de Chile", () => {
  it("es un MultiPolygon recortado a Chile continental", () => {
    expect(CHILE_FEATURE.geometry.type).toBe("MultiPolygon");
    expect(CHILE_FEATURE.geometry.coordinates.length).toBeGreaterThan(0);
    for (const polygon of CHILE_FEATURE.geometry.coordinates) {
      for (const ring of polygon) {
        for (const [lon, lat] of ring) {
          // Las geometrías se seleccionan por ventana (no se recortan anillos),
          // así que se admiten pequeños desbordes costeros.
          expect(lon).toBeGreaterThanOrEqual(-75.8);
          expect(lon).toBeLessThanOrEqual(-66);
          expect(lat).toBeGreaterThanOrEqual(-56);
          expect(lat).toBeLessThanOrEqual(-17);
        }
      }
    }
  });
});

describe("filterYacimientos", () => {
  it("devuelve todas las faenas con el filtro all", () => {
    expect(filterYacimientos(YACIMIENTOS, "all")).toHaveLength(YACIMIENTOS.length);
  });

  it("filtra por clase de operador sin mutar la fuente", () => {
    const codelco = filterYacimientos(YACIMIENTOS, "Codelco");
    expect(codelco.length).toBeGreaterThan(0);
    expect(codelco.every((item) => item.operator === "Codelco")).toBe(true);
    expect(codelco.length).toBeLessThan(YACIMIENTOS.length);
  });
});

describe("formatCoordinates", () => {
  it("formatea hemisferio sur y oeste con decimales chilenos", () => {
    expect(formatCoordinates(-22.32, -68.9)).toBe("22,32° S · 68,90° O");
  });
});

describe("roundSvgCoord", () => {
  it("redondea a 2 decimales por defecto para garantizar paridad SSR/cliente", () => {
    expect(roundSvgCoord(111.60580193327658)).toBe(111.61);
    expect(roundSvgCoord(111.60580193327647)).toBe(111.61);
    expect(roundSvgCoord(42.12345, 3)).toBe(42.123);
  });

  it("normaliza -0 y valores no finitos a 0", () => {
    expect(Object.is(roundSvgCoord(-0.001), 0)).toBe(true);
    expect(roundSvgCoord(Number.NaN)).toBe(0);
    expect(roundSvgCoord(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
