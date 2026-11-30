import { describe, expect, it } from "vitest";
import {
  CHILE_FEATURE,
  filterYacimientos,
  formatCoordinates,
  operatorCounts,
  resolveSelectedId,
  scaleBarFor,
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

describe("operatorCounts", () => {
  it("separa Codelco de privadas", () => {
    const { codelco, privadas } = operatorCounts(YACIMIENTOS);
    expect(codelco + privadas).toBe(YACIMIENTOS.length);
    expect(codelco).toBe(YACIMIENTOS.filter((item) => item.operator === "Codelco").length);
    expect(operatorCounts([])).toEqual({ codelco: 0, privadas: 0 });
  });
});

describe("resolveSelectedId", () => {
  const visible = YACIMIENTOS.slice(0, 3);

  it("conserva la selección si sigue visible", () => {
    expect(resolveSelectedId(visible, visible[1].id)).toBe(visible[1].id);
  });

  it("cae a la primera visible si la selección quedó filtrada", () => {
    expect(resolveSelectedId(visible, "no-existe")).toBe(visible[0].id);
  });

  it("devuelve cadena vacía si no hay faenas visibles", () => {
    expect(resolveSelectedId([], "escondida")).toBe("");
  });
});

describe("scaleBarFor", () => {
  it("convierte 200 km a px con la escala local a 34° S", () => {
    // Proyección lineal ficticia: 10 px por grado de longitud.
    const bar = scaleBarFor(([lon, lat]) => [lon * 10, lat * 10]);
    const kmPerDegree = 111.32 * Math.cos((34 * Math.PI) / 180);
    expect(bar?.targetKm).toBe(200);
    expect(bar?.px).toBeCloseTo((200 / kmPerDegree) * 10, 6);
  });

  it("devuelve null si la proyección no resuelve el punto", () => {
    expect(scaleBarFor(() => null)).toBeNull();
  });
});
