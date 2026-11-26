/**
 * Exportaciones de menas y metales de Chile como % de exportaciones de mercancías.
 * World Bank WDI / UN Comtrade — TX.VAL.MMTL.ZS.UN, licencia CC BY 4.0.
 * Fuente real externa: no corresponde exclusivamente a cobre ni a producción minera.
 */
export const WORLD_BANK_INDICATOR = "TX.VAL.MMTL.ZS.UN";
export const WORLD_BANK_SOURCE =
  "https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN?locations=CL";
export const WORLD_BANK_API =
  "https://api.worldbank.org/v2/country/CHL/indicator/TX.VAL.MMTL.ZS.UN?format=json&date=2000:2025&per_page=100";

export type MiningObservation = { year: number; percentage: number };
export type AnnualChange = MiningObservation & { changePp: number | null };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Convertir respuesta API v2 a una serie limpia, sin imputar datos faltantes. */
/** La API responde `[metadatos, observaciones[]]`; cualquier otra forma es un error. */
function observacionesCrudas(payload: unknown): unknown[] {
  if (!Array.isArray(payload) || payload.length < 2 || !Array.isArray(payload[1])) {
    throw new Error("Formato de respuesta inválido");
  }
  return payload[1];
}

function esAnioValido(year: unknown): year is string {
  return typeof year === "string" && /^20[0-9]{2}$/.test(year);
}

function esPorcentajeValido(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

/** Observación utilizable o null: sin imputar ni corregir valores dudosos. */
function observacionDe(item: unknown): MiningObservation | null {
  if (!isObject(item)) return null;
  if (!esAnioValido(item.date) || !esPorcentajeValido(item.value)) return null;
  return { year: Number(item.date), percentage: item.value };
}

export function parseWorldBankData(payload: unknown): MiningObservation[] {
  const unique = new Map<number, number>();
  for (const item of observacionesCrudas(payload)) {
    const observacion = observacionDe(item);
    if (observacion) unique.set(observacion.year, observacion.percentage);
  }
  return [...unique.entries()]
    .map(([year, percentage]) => ({ year, percentage }))
    .sort((a, b) => a.year - b.year);
}

export function annualChanges(observations: MiningObservation[]): AnnualChange[] {
  return observations.map((entry, index) => {
    const prior = observations[index - 1];
    return {
      ...entry,
      changePp: prior && prior.year === entry.year - 1 ? entry.percentage - prior.percentage : null,
    };
  });
}

function ventanaFueraDeRango(length: number, index: number, window: number): boolean {
  return index < window - 1 || window < 1 || index >= length;
}

export function trailingAverage(
  observations: MiningObservation[],
  index: number,
  window = 3,
): number | null {
  if (ventanaFueraDeRango(observations.length, index, window)) return null;
  const sample = observations.slice(index - window + 1, index + 1);
  if (sample.some((entry, offset) => offset > 0 && entry.year !== sample[offset - 1].year + 1)) {
    return null;
  }
  return sample.reduce((sum, entry) => sum + entry.percentage, 0) / sample.length;
}

/** MAE retrospectivo walk-forward: usa solo los 3 años anteriores de cada predicción. */
export function movingAverageBacktest(observations: MiningObservation[], maxHorizon = 5) {
  const testable = observations.flatMap((entry, index) => {
    const lastThree = observations.slice(index - 3, index);
    if (
      lastThree.length !== 3 ||
      lastThree[0].year !== entry.year - 3 ||
      lastThree[1].year !== entry.year - 2 ||
      lastThree[2].year !== entry.year - 1
    ) {
      return [];
    }
    const estimate = lastThree.reduce((sum, item) => sum + item.percentage, 0) / 3;
    const naive = lastThree[2].percentage;
    return [{ year: entry.year, actual: entry.percentage, estimate, naive }];
  });
  const test = testable.slice(-maxHorizon);
  if (test.length < 3) return null;
  const mae = (key: "estimate" | "naive") =>
    test.reduce((sum, item) => sum + Math.abs(item.actual - item[key]), 0) / test.length;
  const latest = trailingAverage(observations, observations.length - 1, 3);
  const last = observations[observations.length - 1];
  return {
    evaluatedYears: test.map((point) => point.year),
    meanAbsoluteErrorPp: mae("estimate"),
    naiveErrorPp: mae("naive"),
    nextYear: latest !== null && last ? last.year + 1 : null,
    indicativeEstimate: latest,
  };
}

export async function fetchChileMiningExports(): Promise<MiningObservation[]> {
  const response = await fetch(WORLD_BANK_API, {
    headers: { Accept: "application/json" },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("No se pudo consultar la fuente externa");
  const result = parseWorldBankData(await response.json());
  if (result.length === 0) throw new Error("La fuente no devolvió observaciones utilizables");
  return result;
}
