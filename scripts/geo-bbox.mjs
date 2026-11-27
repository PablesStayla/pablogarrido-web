/**
 * Caja envolvente de anillos de coordenadas. Vive aparte de
 * prepare-cartografia-minera.mjs (que se ejecuta al importarlo) para poder
 * probarse sin efectos.
 */

/** Mínimo y máximo de una lista; los valores no comparables (NaN) se ignoran. */
export function rangeOf(values) {
  const range = { min: Infinity, max: -Infinity };
  for (const value of values) {
    if (value < range.min) range.min = value;
    if (value > range.max) range.max = value;
  }
  return range;
}

/** Caja de un anillo de pares [lon, lat]; un anillo vacío da ±Infinity. */
export function ringBbox(ring) {
  const lon = rangeOf(ring.map(([lonValue]) => lonValue));
  const lat = rangeOf(ring.map(([, latValue]) => latValue));
  return { lonMin: lon.min, lonMax: lon.max, latMin: lat.min, latMax: lat.max };
}
