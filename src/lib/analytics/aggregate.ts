import { channelOf, percentile } from "./shared";

/**
 * Agregación pura del informe de analítica: recibe filas ya consultadas y
 * devuelve la forma que consume el panel. Sin BD, testeable de forma unitaria.
 */

export type FilaDiaria = { day: string; views: number; visitors: number; sessions: number };
export type FilaVital = { label: string; value: number };
export type CampanaTotal = { label: string; value: number; sessions: number };
export type CampanaConversion = { label: string; conversions: number };
export type FilaCanal = { source: string; value: number; sessions: number };
export type FilaConteo = { value: number };

export const VITALS = ["LCP", "INP", "CLS", "TTFB", "FCP"];
export const FUNNEL_LABELS = [
  "Sesiones totales",
  "Scroll profundo (≥ 75 %)",
  "Clic en CV, correo o perfil",
  "Formulario enviado",
];

/** Serie diaria completa: los días sin eventos quedan en cero. */
export function completarDiario(dias: string[], filas: FilaDiaria[]) {
  const daily = new Map(dias.map((key) => [key, { views: 0, visitors: 0, sessions: 0 }]));
  for (const row of filas) {
    const slot = daily.get(row.day);
    if (!slot) continue;
    slot.views = row.views;
    slot.visitors = row.visitors;
    slot.sessions = row.sessions;
  }
  return [...daily].map(([label, values]) => ({ label, ...values }));
}

/** p75 (y tamaño de muestra) por métrica Web Vitals. */
export function calcularVitals(filas: FilaVital[]) {
  return VITALS.map((label) => {
    const values = filas.filter((item) => item.label === label).map((item) => item.value);
    return { label, samples: values.length, p75: percentile(values) };
  });
}

/** Porcentaje o `null` sin denominador (evita divisiones por cero). */
export function tasa(numerador: number, denominador: number): number | null {
  return denominador ? (numerador / denominador) * 100 : null;
}

/** Vistas, sesiones y conversión por campaña UTM. */
export function calcularCampanas(totales: CampanaTotal[], conversiones: CampanaConversion[]) {
  const porEtiqueta = new Map(conversiones.map((row) => [row.label, row.conversions]));
  return totales.map((row) => {
    const converted = porEtiqueta.get(row.label) ?? 0;
    return {
      label: row.label,
      value: row.value,
      sessions: row.sessions,
      conversions: converted,
      rate: tasa(converted, row.sessions),
    };
  });
}

/** Agrupa la procedencia cruda por canal y ordena por vistas. */
export function calcularCanales(filas: FilaCanal[]) {
  const agg = new Map<string, { views: number; sessions: number }>();
  for (const row of filas) {
    const key = channelOf(row.source);
    const slot = agg.get(key) ?? { views: 0, sessions: 0 };
    slot.views += row.value;
    slot.sessions += row.sessions;
    agg.set(key, slot);
  }
  return [...agg.entries()]
    .map(([label, totals]) => ({ label, value: totals.views, sessions: totals.sessions }))
    .sort((a, b) => b.value - a.value);
}

export function primeraSesion(filas: FilaConteo[]): number {
  return filas[0]?.value ?? 0;
}

/** Embudo de sesiones: cada paso como porcentaje de las sesiones totales. */
export function calcularFunnel(sesiones: number[]) {
  const [total] = sesiones;
  return FUNNEL_LABELS.map((label, index) => {
    const usadas = sesiones[index] ?? 0;
    return { label, sessions: usadas, pctOfFirst: tasa(usadas, total) };
  });
}

export function promedioSegundos(activo: number, vistas: number): number | null {
  return vistas ? activo / vistas : null;
}
