import { and, count, countDistinct, desc, eq, gte, lt, type SQL, sql, sum } from "drizzle-orm";
import { type Db, getDb } from "@/db";
import { analyticsEvents as events } from "@/db/schema";
import { chileDayRange } from "@/lib/chile-time";
import {
  calcularCampanas,
  calcularCanales,
  calcularFunnel,
  calcularVitals,
  completarDiario,
  primeraSesion,
  promedioSegundos,
  tasa,
} from "./aggregate";

export type Ranking = { label: string; value: number }[];
export type AssistantObservability = {
  helpful: number;
  unhelpful: number;
  totalFeedback: number;
  helpfulRate: number | null;
  fallbacks: number;
  topFallbackPages: Ranking;
};
const DAY = 86400000;

export type AnalyticsReportWindow = number | { start: number; end: number };

export type AnalyticsPeriodBounds = {
  start: number;
  end: number;
  prevStart: number;
  dailyEnd: number;
};

type Condicion = SQL<unknown> | undefined;
type Columna =
  | typeof events.path
  | typeof events.source
  | typeof events.device
  | typeof events.browser
  | typeof events.country
  | typeof events.campaign;

type Filtros = {
  start: number;
  end: number;
  prevStart: number;
  dailyEnd: number;
  now: number;
  period: Condicion;
  pageviews: Condicion;
  conversions: Condicion;
};

/** Calcula los límites temporales de la ventana actual y la ventana previa equivalente. */
export function buildAnalyticsPeriodBounds(
  window: AnalyticsReportWindow,
  now: number,
): AnalyticsPeriodBounds {
  if (typeof window === "number") {
    const start = now - window * DAY;
    return { start, end: now, prevStart: start - window * DAY, dailyEnd: now };
  }
  const end = Math.max(window.start + DAY, window.end);
  const duration = end - window.start;
  return {
    start: window.start,
    end,
    prevStart: window.start - duration,
    dailyEnd: end - 1,
  };
}

function filtrosDe(window: AnalyticsReportWindow, now: number): Filtros {
  const bounds = buildAnalyticsPeriodBounds(window, now);
  const period = and(gte(events.createdAt, bounds.start), lt(events.createdAt, bounds.end));
  return {
    ...bounds,
    now,
    period,
    pageviews: and(period, eq(events.name, "pageview")),
    conversions: and(
      period,
      sql`${events.name} IN ('cv_download','email_click','contact_success')`,
    ),
  };
}

async function resumen(db: Db, desde: number, hasta: number) {
  const [row] = await db
    .select({
      views: count(),
      visitors: countDistinct(events.visitorId),
      sessions: countDistinct(events.sessionId),
      active: sum(events.activeSeconds),
      depth: sql<number>`coalesce(avg(${events.scrollDepth}), 0)`,
    })
    .from(events)
    .where(
      and(gte(events.createdAt, desde), lt(events.createdAt, hasta), eq(events.name, "pageview")),
    );
  return { ...row, active: Number(row.active ?? 0), depth: Number(row.depth) };
}

function ranking(db: Db, column: Columna, where: Condicion): Promise<Ranking> {
  return db
    .select({ label: column, value: count() })
    .from(events)
    .where(where)
    .groupBy(column)
    .orderBy(desc(count()))
    .limit(10);
}

async function consultasBase(db: Db, f: Filtros) {
  return Promise.all([
    resumen(db, f.start, f.end),
    resumen(db, f.prevStart, f.start),
    ranking(db, events.path, f.pageviews),
    ranking(db, events.source, f.pageviews),
    ranking(db, events.device, f.pageviews),
    ranking(db, events.browser, f.pageviews),
    ranking(db, events.country, f.pageviews),
  ]);
}

async function consultasActividad(db: Db, f: Filtros) {
  return Promise.all([
    // UTM por reclutador: páginas vistas, sesiones y conversión por campaña.
    db
      .select({
        label: events.campaign,
        value: count(),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(and(f.pageviews, sql`${events.campaign} <> ''`))
      .groupBy(events.campaign)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ label: events.campaign, conversions: countDistinct(events.sessionId) })
      .from(events)
      .where(and(f.conversions, sql`${events.campaign} <> ''`))
      .groupBy(events.campaign),
    db
      .select({ label: events.name, value: count() })
      .from(events)
      .where(
        and(
          f.period,
          sql`${events.name} NOT IN ('pageview','section_view','performance','client_error','assistant_feedback','assistant_fallback')`,
        ),
      )
      .groupBy(events.name)
      .orderBy(desc(count())),
    db
      .select({ label: events.label, value: count() })
      .from(events)
      .where(and(f.period, eq(events.name, "section_view")))
      .groupBy(events.label)
      .orderBy(desc(count()))
      .limit(15),
  ]);
}

async function consultasSeries(db: Db, f: Filtros) {
  return Promise.all([
    // Agregación directa por día de Chile: vistas, visitantes únicos y
    // sesiones por día (evita la doble cuenta de visitantes entre horas).
    db
      .select({
        day: sql<string>`to_char(to_timestamp(${events.createdAt} / 1000.0) AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')`,
        views: count(),
        visitors: countDistinct(events.visitorId),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(f.pageviews)
      .groupBy(
        sql`to_char(to_timestamp(${events.createdAt} / 1000.0) AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')`,
      )
      .orderBy(
        sql`to_char(to_timestamp(${events.createdAt} / 1000.0) AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')`,
      ),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(gte(events.updatedAt, f.now - 5 * 60000), eq(events.name, "pageview"))),
    db
      .select({ label: events.label, value: events.value })
      .from(events)
      .where(and(f.period, eq(events.name, "performance")))
      .orderBy(desc(events.createdAt))
      .limit(10000),
  ]);
}

/** CTE con la primera o última página de cada sesión. */
function ctePagina(db: Db, f: Filtros, nombre: "first_pv" | "last_pv", orden: "asc" | "desc") {
  return db.$with(nombre).as(
    db
      .select({
        path: events.path,
        session: events.sessionId,
        rn: sql<number>`row_number() over (partition by ${events.sessionId} order by ${events.createdAt} ${sql.raw(orden)})`.as(
          "rn",
        ),
      })
      .from(events)
      .where(f.pageviews),
  );
}

async function consultasEngagement(db: Db, f: Filtros) {
  return Promise.all([
    db
      .select({ session: events.sessionId })
      .from(events)
      .where(f.pageviews)
      .groupBy(events.sessionId)
      .having(
        sql`count(*) > 1 OR sum(${events.activeSeconds}) >= 10 OR max(${events.scrollDepth}) >= 75`,
      ),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(f.period, sql`${events.name} IN ('cv_download','email_click','contact_success')`)),
    // Canales: agrupación JS de la procedencia cruda.
    db
      .select({
        source: events.source,
        value: count(),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(f.pageviews)
      .groupBy(events.source),
  ]);
}

/** Scroll por página y páginas de entrada/salida de cada sesión. */
async function consultasNavegacion(db: Db, f: Filtros) {
  const firstPv = ctePagina(db, f, "first_pv", "asc");
  const lastPv = ctePagina(db, f, "last_pv", "desc");
  return Promise.all([
    // Mapa de scroll por página: sesiones que alcanzan cada umbral.
    db
      .select({
        path: events.path,
        views: count(),
        s25: sql<number>`count(distinct ${events.sessionId}) filter (where ${events.scrollDepth} >= 25)`.mapWith(
          Number,
        ),
        s50: sql<number>`count(distinct ${events.sessionId}) filter (where ${events.scrollDepth} >= 50)`.mapWith(
          Number,
        ),
        s75: sql<number>`count(distinct ${events.sessionId}) filter (where ${events.scrollDepth} >= 75)`.mapWith(
          Number,
        ),
        s100: sql<number>`count(distinct ${events.sessionId}) filter (where ${events.scrollDepth} >= 100)`.mapWith(
          Number,
        ),
      })
      .from(events)
      .where(f.pageviews)
      .groupBy(events.path)
      .orderBy(desc(count()))
      .limit(8),
    db
      .with(firstPv)
      .select({ label: firstPv.path, value: count() })
      .from(firstPv)
      .where(eq(firstPv.rn, 1))
      .groupBy(firstPv.path)
      .orderBy(desc(count()))
      .limit(10),
    db
      .with(lastPv)
      .select({ label: lastPv.path, value: count() })
      .from(lastPv)
      .where(eq(lastPv.rn, 1))
      .groupBy(lastPv.path)
      .orderBy(desc(count()))
      .limit(10),
  ]);
}

async function consultasEmbudo(db: Db, f: Filtros) {
  return Promise.all([
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(f.pageviews),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(f.pageviews, gte(events.scrollDepth, 75))),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(f.period, sql`${events.name} IN ('cv_download','email_click','outbound_click')`)),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(f.period, eq(events.name, "contact_success"))),
    db
      .select({ value: count() })
      .from(events)
      .where(and(f.period, eq(events.name, "client_error"))),
  ]);
}

async function consultasAsistente(db: Db, f: Filtros) {
  return Promise.all([
    db
      .select({ label: events.label, value: count() })
      .from(events)
      .where(and(f.period, eq(events.name, "assistant_feedback")))
      .groupBy(events.label),
    db
      .select({ label: events.path, value: count() })
      .from(events)
      .where(and(f.period, eq(events.name, "assistant_fallback")))
      .groupBy(events.path)
      .orderBy(desc(count()))
      .limit(6),
  ]);
}

export function calcularAsistente(
  feedbackRows: Ranking,
  fallbackRows: Ranking,
): AssistantObservability {
  const helpful = feedbackRows.find((row) => row.label === "up")?.value ?? 0;
  const unhelpful = feedbackRows.find((row) => row.label === "down")?.value ?? 0;
  const totalFeedback = helpful + unhelpful;
  const fallbacks = fallbackRows.reduce((acc, row) => acc + row.value, 0);
  return {
    helpful,
    unhelpful,
    totalFeedback,
    helpfulRate: tasa(helpful, totalFeedback),
    fallbacks,
    topFallbackPages: fallbackRows,
  };
}

export async function getAnalyticsReport(window: AnalyticsReportWindow, now = Date.now(), db?: Db) {
  const database = db ?? (await getDb());
  const f = filtrosDe(window, now);
  const [base, actividad, series, engagement, navegacion, embudo, asistente] = await Promise.all([
    consultasBase(database, f),
    consultasActividad(database, f),
    consultasSeries(database, f),
    consultasEngagement(database, f),
    consultasNavegacion(database, f),
    consultasEmbudo(database, f),
    consultasAsistente(database, f),
  ]);
  const [current, previous, pages, sources, devices, browsers, countries] = base;
  const [campaignTotals, campaignConversions, actions, sections] = actividad;
  const [dailyRows, live, vitalRows] = series;
  const [engaged, converted, channelRows] = engagement;
  const [scrollRows, entries, exits] = navegacion;
  const [funnelTotal, funnelScroll, funnelIntent, funnelContact, errors] = embudo;
  const [assistantFeedback, assistantFallbacks] = asistente;
  return {
    current,
    previous,
    pages,
    sources,
    devices,
    browsers,
    countries,
    campaigns: calcularCampanas(campaignTotals, campaignConversions),
    channels: calcularCanales(channelRows),
    scrollmap: scrollRows,
    entries,
    exits,
    funnel: calcularFunnel(
      [funnelTotal, funnelScroll, funnelIntent, funnelContact].map(primeraSesion),
    ),
    actions,
    sections,
    daily: completarDiario(chileDayRange(f.start, f.dailyEnd), dailyRows),
    live: live[0].value,
    errors: errors[0].value,
    vitals: calcularVitals(vitalRows),
    vitalSampleCapped: vitalRows.length === 10000,
    engagementRate: tasa(engaged.length, current.sessions),
    conversionRate: tasa(converted[0].value, current.sessions),
    averageSeconds: promedioSegundos(current.active, current.views),
    assistant: calcularAsistente(assistantFeedback, assistantFallbacks),
  };
}
