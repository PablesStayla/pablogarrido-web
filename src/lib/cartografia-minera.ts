/**
 * Datos del caso «Cartografía minera de Chile» (/casos/cartografia-minera).
 *
 * - `CHILE_FEATURE`: geometría de Chile continental desde Natural Earth 50m
 *   (dominio público), recortada y redondeada por
 *   `scripts/prepare-cartografia-minera.mjs` (--write / --check).
 * - `YACIMIENTOS`: 14 faenas de cobre con coordenadas aproximadas del distrito
 *   (±10 km), recopiladas de literatura y fuentes públicas. No es cartografía
 *   oficial ni datos de Sernageomin/Cochilco; tiene fines ilustrativos.
 */
import type { Feature, MultiPolygon, Point } from "geojson";
import chileJson from "./cartografia-minera.chile.json";
import yacimientosJson from "./cartografia-minera.yacimientos.json";

export type OperatorClass = "Codelco" | "Privada";
export type OperatorFilter = "all" | OperatorClass;

export type Yacimiento = {
  id: string;
  name: string;
  region: string;
  commodity: string;
  method: string;
  operator: OperatorClass;
  lon: number;
  lat: number;
};

export const CHILE_FEATURE = chileJson as unknown as Feature<
  MultiPolygon,
  { name: string; source: string; note: string }
>;

type YacimientoFeature = Feature<
  Point,
  {
    id: string;
    name: string;
    region: string;
    commodity: string;
    method: string;
    operator: OperatorClass;
  }
>;

const yacimientoCollection = yacimientosJson as unknown as {
  features: YacimientoFeature[];
};

export const YACIMIENTOS: readonly Yacimiento[] = yacimientoCollection.features.map(
  ({ properties, geometry }) => ({
    id: properties.id,
    name: properties.name,
    region: properties.region,
    commodity: properties.commodity,
    method: properties.method,
    operator: properties.operator,
    lon: geometry.coordinates[0],
    lat: geometry.coordinates[1],
  }),
);

export const OPERATOR_FILTERS: readonly { value: OperatorFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "Codelco", label: "Codelco" },
  { value: "Privada", label: "Privadas" },
];

export function filterYacimientos(
  list: readonly Yacimiento[],
  filter: OperatorFilter,
): Yacimiento[] {
  return filter === "all" ? [...list] : list.filter((item) => item.operator === filter);
}

/** Coordenadas en formato chileno: 22,32° S · 68,90° O. */
export function formatCoordinates(lat: number, lon: number): string {
  const format = (value: number) =>
    Math.abs(value).toLocaleString("es-CL", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const ns = lat < 0 ? "S" : "N";
  const we = lon < 0 ? "O" : "E";
  return `${format(lat)}° ${ns} · ${format(lon)}° ${we}`;
}

/** Conteo por operador para leyenda y pie del mapa. */
export function operatorCounts(list: readonly Yacimiento[]): { codelco: number; privadas: number } {
  const codelco = list.filter((item) => item.operator === "Codelco").length;
  return { codelco, privadas: list.length - codelco };
}

/** Mantiene la selección si sigue visible; si no, toma la primera visible ("" si no hay). */
export function resolveSelectedId(visible: readonly Yacimiento[], selectedId: string): string {
  if (visible.some((item) => item.id === selectedId)) return selectedId;
  return visible[0]?.id ?? "";
}

type Projector = (point: [number, number]) => [number, number] | null;

/**
 * Escala gráfica honesta: largo en px de `targetKm` medido a 34° S, donde la
 * deformación de Mercator para Chile central es representativa.
 */
export function scaleBarFor(
  project: Projector,
  targetKm = 200,
): { px: number; targetKm: number } | null {
  const a = project([-70, -34]);
  const b = project([-69, -34]);
  if (!a || !b) return null;
  const pxPerDegree = Math.abs(b[0] - a[0]);
  const kmPerDegree = 111.32 * Math.cos((34 * Math.PI) / 180);
  return { px: (targetKm / kmPerDegree) * pxPerDegree, targetKm };
}
