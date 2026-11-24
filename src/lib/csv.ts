/**
 * Serializador CSV seguro (RFC 4180 + BOM UTF-8 para Excel en español)
 * con neutralización de inyección de fórmulas (`=`, `+`, `-`, `@`, tab, CR).
 */

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** Escapa una celda individual y neutraliza prefijos de fórmula peligrosos. */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  const needsQuotes = /[",\r\n]/.test(safe);
  if (!needsQuotes) return safe;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Genera un documento CSV con BOM UTF-8, cabeceras y filas escapadas. */
export function toCsv(headers: readonly string[], rows: ReadonlyArray<readonly unknown[]>): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}\r\n`;
}
