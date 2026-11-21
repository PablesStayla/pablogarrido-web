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

/**
 * Redondea coordenadas proyectadas para SVG a decimales fijos, evitando
 * discrepancias de hidratación SSR/cliente por precisión flotante entre motores JS.
 */
export function roundSvgCoord(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Number(value.toFixed(decimals));
  return rounded === 0 ? 0 : rounded;
}
