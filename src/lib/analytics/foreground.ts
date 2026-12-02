/**
 * Tiempo en primer plano y profundidad de scroll de una página medida.
 * Prefiere la API nativa de `visibility-state`; si no existe, acumula por cambios de visibilidad.
 */

export type ForegroundSample = {
  entries: PerformanceEntry[];
  start: number;
  seconds: number;
  visibleSince: number | null;
  now?: number;
};

/** Segundos en primer plano: API nativa si está disponible; fallback por visibilidad. */
export function computeForegroundSeconds(sample: ForegroundSample): number {
  const { entries, start, seconds, visibleSince, now = performance.now() } = sample;
  if (entries.length) {
    let duration = 0;
    entries.forEach((entry, i) => {
      if (entry.name === "visible") {
        duration += Math.max(
          0,
          (entries[i + 1]?.startTime ?? now) - Math.max(start, entry.startTime),
        );
      }
    });
    return Math.min(3600, Math.floor(duration / 1000));
  }
  const live = visibleSince === null ? 0 : (now - visibleSince) / 1000;
  return Math.min(3600, Math.floor(seconds + live));
}

export type ForegroundClockOptions = {
  now?: () => number;
  entries?: () => PerformanceEntry[];
  visible: boolean;
};

export function createForegroundClock(options: ForegroundClockOptions) {
  const now = options.now ?? (() => performance.now());
  const entries = options.entries ?? (() => performance.getEntriesByType("visibility-state"));
  const start = now();
  let seconds = 0;
  let visibleSince: number | null = options.visible ? start : null;

  return {
    hide() {
      if (visibleSince !== null) seconds += (now() - visibleSince) / 1000;
      visibleSince = null;
    },
    show() {
      visibleSince = now();
    },
    read: () =>
      computeForegroundSeconds({ entries: entries(), start, seconds, visibleSince, now: now() }),
  };
}

/** Profundidad máxima de scroll (0–100) alcanzada en la página. */
export function createScrollDepth() {
  let depth = 0;
  return {
    update(scrollY: number, viewport: number, height: number) {
      const percent = Math.round(((scrollY + viewport) / height) * 100);
      depth = Math.max(depth, Math.min(100, percent));
    },
    value: () => depth,
  };
}
