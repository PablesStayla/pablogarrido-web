import { addIsoDays, chileMidnightMs, isIsoDay } from "@/lib/analytics/date-range";

/**
 * Utilidades puras para normalizar, construir URLs y filtrar búsquedas en el
 * registro de auditoría del panel de administración.
 */

const MAX_AUDIT_QUERY_LENGTH = 120;

/** Limpia la consulta de búsqueda (recorta espacios y acota su longitud). */
export function normalizeAuditQuery(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_AUDIT_QUERY_LENGTH);
}

/** Valida y normaliza una fecha calendario `YYYY-MM-DD`, o devuelve cadena vacía. */
export function normalizeAuditDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return isIsoDay(trimmed) ? trimmed : "";
}

/**
 * Normaliza un rango de fechas `from`/`to` (`YYYY-MM-DD`). Si ambas fechas son
 * válidas y `from > to`, las ordena cronológicamente.
 */
export function normalizeAuditDateRange(
  fromInput: unknown,
  toInput: unknown,
): { from: string; to: string } {
  const from = normalizeAuditDate(fromInput);
  const to = normalizeAuditDate(toInput);
  if (from && to && from > to) {
    return { from: to, to: from };
  }
  return { from, to };
}

/**
 * Convierte `from`/`to` (`YYYY-MM-DD` en `America/Santiago`) a límites UTC
 * inclusivos al inicio de `from` y exclusivos al inicio del día siguiente a `to`.
 */
export function resolveAuditDateBounds(
  fromInput: unknown,
  toInput: unknown,
): { from: string; to: string; start?: Date; endExclusive?: Date } {
  const { from, to } = normalizeAuditDateRange(fromInput, toInput);
  return {
    from,
    to,
    start: from ? new Date(chileMidnightMs(from)) : undefined,
    endExclusive: to ? new Date(chileMidnightMs(addIsoDays(to, 1))) : undefined,
  };
}

/** Escapa comodines de SQL LIKE/ILIKE (`\`, `%`, `_`) para búsqueda literal. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

/** Construye el patrón `%...%` para PostgreSQL ILIKE, o `null` si está vacío. */
export function buildAuditLikePattern(query: unknown): string | null {
  const normalized = normalizeAuditQuery(query);
  if (!normalized) return null;
  return `%${escapeLikePattern(normalized)}%`;
}

export type AuditFilterState = {
  action: string;
  q: string;
  from?: string;
  to?: string;
};

/**
 * Construye la URL de `/admin/auditoria` preservando los filtros activos (`q`,
 * `action`, `from`, `to`) y el número de página cuando corresponde.
 */
export function buildAuditHref(
  current: AuditFilterState,
  next: { page?: number; action?: string; q?: string; from?: string; to?: string },
): string {
  const params = new URLSearchParams();
  const nextQ = normalizeAuditQuery(next.q !== undefined ? next.q : current.q);
  const nextAction = (next.action !== undefined ? next.action : current.action).trim();
  const { from: nextFrom, to: nextTo } = normalizeAuditDateRange(
    next.from !== undefined ? next.from : current.from,
    next.to !== undefined ? next.to : current.to,
  );
  const nextPage = next.page ?? 1;

  if (nextQ) params.set("q", nextQ);
  if (nextAction) params.set("action", nextAction);
  if (nextFrom) params.set("from", nextFrom);
  if (nextTo) params.set("to", nextTo);
  if (nextPage > 1) params.set("page", String(nextPage));

  const suffix = params.toString();
  return suffix ? `/admin/auditoria?${suffix}` : "/admin/auditoria";
}

/** Comprueba en memoria si una entrada de auditoría coincide con la búsqueda por usuario o entidad. */
export function matchesAuditQuery(
  entry: { userEmail: string; entity: string },
  query: unknown,
): boolean {
  const normalized = normalizeAuditQuery(query).toLocaleLowerCase("es-CL");
  if (!normalized) return true;
  return (
    entry.userEmail.toLocaleLowerCase("es-CL").includes(normalized) ||
    entry.entity.toLocaleLowerCase("es-CL").includes(normalized)
  );
}

/** Comprueba en memoria si una fecha cae dentro de los límites resueltos para auditoría. */
export function matchesAuditDateRange(
  createdAt: Date,
  fromInput: unknown,
  toInput: unknown,
): boolean {
  const { start, endExclusive } = resolveAuditDateBounds(fromInput, toInput);
  if (start && createdAt < start) return false;
  if (endExclusive && createdAt >= endExclusive) return false;
  return true;
}

/** Acción humana registrada para operaciones destructivas de borrado en el panel. */
export const CRITICAL_AUDIT_ACTION = "eliminó";

/** Ventana móvil por defecto para alertas de eventos críticos en el Dashboard (24 horas). */
export const CRITICAL_AUDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

const DESTRUCTIVE_EVENT_RE = /(?:^|\.)delete(?:_|$)/i;

export type CriticalAuditCandidate = {
  id?: number;
  userEmail?: string;
  action: string;
  entity: string;
  detail?: string;
  event?: string;
  createdAt: Date;
};

export type CriticalAuditEntityCount = {
  entity: string;
  count: number;
};

export type CriticalAuditSummary<T extends CriticalAuditCandidate = CriticalAuditCandidate> = {
  count: number;
  windowHours: number;
  cutoff: Date;
  byEntity: CriticalAuditEntityCount[];
  summaryLabel: string;
  recent: T[];
  auditHref: string;
};

/**
 * Determina si una entrada de auditoría corresponde a una acción destructiva
 * crítica (borrado de cursos, plantillas, lecciones, proyectos, mensajes, etc.).
 */
export function isCriticalAuditEntry(
  entry: Pick<CriticalAuditCandidate, "action" | "event">,
): boolean {
  const normalizedAction = entry.action.trim().toLocaleLowerCase("es-CL");
  if (normalizedAction === CRITICAL_AUDIT_ACTION) return true;
  if (typeof entry.event === "string" && DESTRUCTIVE_EVENT_RE.test(entry.event.trim())) {
    return true;
  }
  return false;
}

const PLURAL_ENTITY_LABELS: Record<string, string> = {
  curso: "cursos",
  plantilla: "plantillas",
  lección: "lecciones",
  proyecto: "proyectos",
  experiencia: "experiencias",
  educación: "educaciones",
  certificación: "certificaciones",
  idioma: "idiomas",
  habilidad: "habilidades",
  mensaje: "mensajes",
};

function formatEntityCount(entity: string, count: number): string {
  const clean = entity.trim().toLocaleLowerCase("es-CL") || "registro";
  if (count === 1) return `1 ${clean}`;
  const plural = PLURAL_ENTITY_LABELS[clean] ?? `${clean}s`;
  return `${count} ${plural}`;
}

/**
 * Filtra y resume los eventos de auditoría críticos ocurridos dentro de la
 * ventana móvil indicada (por defecto, las últimas 24 horas).
 */
export function summarizeCriticalAuditEvents<T extends CriticalAuditCandidate>(
  entries: readonly T[],
  now: Date = new Date(),
  windowMs: number = CRITICAL_AUDIT_WINDOW_MS,
): CriticalAuditSummary<T> {
  const safeWindowMs =
    Number.isFinite(windowMs) && windowMs > 0 ? windowMs : CRITICAL_AUDIT_WINDOW_MS;
  const nowMs = now.getTime();
  const cutoff = new Date(nowMs - safeWindowMs);
  const windowHours = Math.max(1, Math.round(safeWindowMs / (60 * 60 * 1000)));

  const matching = entries
    .filter((entry) => {
      if (!isCriticalAuditEntry(entry)) return false;
      const ts = entry.createdAt instanceof Date ? entry.createdAt.getTime() : Number.NaN;
      return Number.isFinite(ts) && ts >= cutoff.getTime() && ts <= nowMs + 60_000;
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const countsMap = new Map<string, number>();
  for (const item of matching) {
    const key = item.entity.trim().toLocaleLowerCase("es-CL") || "registro";
    countsMap.set(key, (countsMap.get(key) ?? 0) + 1);
  }

  const byEntity: CriticalAuditEntityCount[] = [...countsMap.entries()]
    .map(([entity, count]) => ({ entity, count }))
    .sort((a, b) => b.count - a.count || a.entity.localeCompare(b.entity, "es-CL"));

  const summaryLabel =
    matching.length === 0
      ? `Sin acciones destructivas en las últimas ${windowHours} h`
      : byEntity.map(({ entity, count }) => formatEntityCount(entity, count)).join(" · ");

  return {
    count: matching.length,
    windowHours,
    cutoff,
    byEntity,
    summaryLabel,
    recent: matching.slice(0, 3),
    auditHref: buildAuditHref({ action: "", q: "" }, { action: CRITICAL_AUDIT_ACTION, page: 1 }),
  };
}
