import { and, eq, gt, isNull, lte, or, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";

export const PUBLIC_DATA_TTL = 300;

export type PublishStatus = "draft" | "published" | "scheduled";

/**
 * Envuelve `unstable_cache`. En desarrollo (y por tanto en los E2E, que corren
 * `next dev`) la caché se omite: los servidores locales no persisten Data Cache
 * de forma fiable y una lectura vacía pre-semilla quedaría congelada 300 s.
 * En producción la caché con tags e invalidación está activa.
 */
export function cachePublic<T, A extends unknown[]>(
  fn: (...args: A) => Promise<T>,
  key: string[],
  options: { revalidate: number; tags: string[] },
): (...args: A) => Promise<T> {
  if (process.env.NODE_ENV === "development") return fn;
  return unstable_cache(fn, key, options);
}

/** Escapa comodines de LIKE para que la búsqueda sea literal. */
export function likeTerm(query: string): string {
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
}

/** Extrae de forma segura el primer conteo numérico de una consulta `count()`. */
export function firstCount(rows: { value: number }[]): number {
  const head = rows[0];
  return head ? head.value : 0;
}

/** Filtro SQL estándar para registros públicos visibles en el instante actual. */
export function visibleNowFilter(
  statusColumn: PgColumn,
  deletedAtColumn: PgColumn,
  publishAtColumn: PgColumn,
  now = new Date(),
): SQL | undefined {
  return and(
    eq(statusColumn, "published"),
    isNull(deletedAtColumn),
    or(isNull(publishAtColumn), lte(publishAtColumn, now)),
  );
}

/**
 * Filtro de listado del panel. "published" significa visible ahora (no
 * programado a futuro); "scheduled" es publicado con fecha futura.
 */
export function publishStatusFilter(
  status: PublishStatus | undefined,
  statusColumn: PgColumn,
  publishAtColumn: PgColumn,
): SQL | undefined {
  if (!status) return undefined;
  if (status === "scheduled") {
    return and(eq(statusColumn, "published"), gt(publishAtColumn, new Date()));
  }
  if (status === "published") {
    return and(
      eq(statusColumn, "published"),
      or(isNull(publishAtColumn), lte(publishAtColumn, new Date())),
    );
  }
  return eq(statusColumn, status);
}
