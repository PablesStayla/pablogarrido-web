import { and, count, countDistinct, desc, eq, gte, lt, sql, sum } from "drizzle-orm";
import { getDb } from "@/db";
import { analyticsEvents as events } from "@/db/schema";
import { chileDay, chileDayRange } from "@/lib/chile-time";
import { type AnalyticsRangeInput, resolveAnalyticsRange } from "./date-range";
import { isVitalMetric, type PerformanceSample } from "./performance";
import { channelOf, percentile } from "./shared";

export type Ranking = { label: string; value: number }[];

type VitalRow = {
  label: string;
  value: number;
  path: string;
  device: string;
  createdAt: number;
};

function buildDailySeries(
  dayKeys: readonly string[],
  dailyRows: readonly { day: string; views: number; visitors: number; sessions: number }[],
) {
  const daily = new Map(dayKeys.map((key) => [key, { views: 0, visitors: 0, sessions: 0 }]));
  for (const row of dailyRows) {
    const slot = daily.get(row.day);
    if (slot) {
      slot.views = row.views;
      slot.visitors = row.visitors;
      slot.sessions = row.sessions;
    }
  }
  return [...daily].map(([label, values]) => ({ label, ...values }));
}

function buildPerformanceSamples(vitalRows: readonly VitalRow[]): PerformanceSample[] {
  const samples: PerformanceSample[] = [];
  for (let index = vitalRows.length - 1; index >= 0; index -= 1) {
    const row = vitalRows[index];
    if (!row || !isVitalMetric(row.label)) continue;
    samples.push({
      day: chileDay(row.createdAt),
      metric: row.label,
      value: row.value,
      path: row.path,
      device: row.device,
    });
  }
  return samples;
}

function buildChannels(
  channelRows: readonly { source: string; value: number; sessions: number }[],
) {
  const channelsAgg = new Map<string, { views: number; sessions: number }>();
  for (const row of channelRows) {
    const key = channelOf(row.source);
    const slot = channelsAgg.get(key) ?? { views: 0, sessions: 0 };
    slot.views += row.value;
    slot.sessions += row.sessions;
    channelsAgg.set(key, slot);
  }
  return [...channelsAgg.entries()]
    .map(([label, totals]) => ({ label, value: totals.views, sessions: totals.sessions }))
    .sort((a, b) => b.value - a.value);
}

function buildFunnel(sessions: readonly number[]) {
  const labels = [
    "Sesiones totales",
    "Scroll profundo (≥ 75 %)",
    "Clic en CV, correo o perfil",
    "Formulario enviado",
  ];
  const base = sessions[0] ?? 0;
  return labels.map((label, index) => ({
    label,
    sessions: sessions[index] ?? 0,
    pctOfFirst: base ? ((sessions[index] ?? 0) / base) * 100 : null,
  }));
}

export async function getAnalyticsReport(
  rangeInput: number | AnalyticsRangeInput = 30,
  now = Date.now(),
) {
  const db = await getDb();
  const range = resolveAnalyticsRange(rangeInput, now);
  const start = range.startMs;
  const end = range.endMs;
  const period = and(gte(events.createdAt, start), lt(events.createdAt, end));
  const pageviews = and(period, eq(events.name, "pageview"));
  const conversions = and(
    period,
    sql`${events.name} IN ('cv_download','email_click','contact_success')`,
  );
  const summary = async (from: number, to: number) => {
    const rows = await db
      .select({
        views: count(),
        visitors: countDistinct(events.visitorId),
        sessions: countDistinct(events.sessionId),
        active: sum(events.activeSeconds),
        depth: sql<number>`coalesce(avg(${events.scrollDepth}), 0)`,
      })
      .from(events)
      .where(
        and(gte(events.createdAt, from), lt(events.createdAt, to), eq(events.name, "pageview")),
      );
    const row = rows[0];
    return {
      views: Number(row?.views ?? 0),
      visitors: Number(row?.visitors ?? 0),
      sessions: Number(row?.sessions ?? 0),
      active: Number(row?.active ?? 0),
      depth: Number(row?.depth ?? 0),
    };
  };
  const rank = async (
    column:
      | typeof events.path
      | typeof events.source
      | typeof events.device
      | typeof events.browser
      | typeof events.country
      | typeof events.campaign,
  ): Promise<Ranking> =>
    db
      .select({ label: column, value: count() })
      .from(events)
      .where(pageviews)
      .groupBy(column)
      .orderBy(desc(count()))
      .limit(10);
  // Páginas de entrada y de salida: primera y última página de cada sesión.
  const firstPv = db.$with("first_pv").as(
    db
      .select({
        path: events.path,
        session: events.sessionId,
        rn: sql<number>`row_number() over (partition by ${events.sessionId} order by ${events.createdAt} asc)`.as(
          "rn",
        ),
      })
      .from(events)
      .where(pageviews),
  );
  const lastPv = db.$with("last_pv").as(
    db
      .select({
        path: events.path,
        session: events.sessionId,
        rn: sql<number>`row_number() over (partition by ${events.sessionId} order by ${events.createdAt} desc)`.as(
          "rn",
        ),
      })
      .from(events)
      .where(pageviews),
  );
  const dayExpr = sql<string>`to_char(to_timestamp(${events.createdAt} / 1000.0) AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')`;
  const [
    current,
    previous,
    pages,
    sources,
    devices,
    browsers,
    countries,
    campaignTotals,
    campaignConversions,
    actions,
    sections,
    dailyRows,
    live,
    vitalRows,
    engaged,
    converted,
    channelRows,
    scrollRows,
    entries,
    exits,
    funnelTotal,
    funnelScroll,
    funnelIntent,
    funnelContact,
    dailyErrorRows,
  ] = await Promise.all([
    summary(start, end),
    summary(range.prevStartMs, range.prevEndMs),
    rank(events.path),
    rank(events.source),
    rank(events.device),
    rank(events.browser),
    rank(events.country),
    // UTM por reclutador: páginas vistas, sesiones y conversión por campaña.
    db
      .select({
        label: events.campaign,
        value: count(),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(and(pageviews, sql`${events.campaign} <> ''`))
      .groupBy(events.campaign)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ label: events.campaign, conversions: countDistinct(events.sessionId) })
      .from(events)
      .where(and(conversions, sql`${events.campaign} <> ''`))
      .groupBy(events.campaign),
    db
      .select({ label: events.name, value: count() })
      .from(events)
      .where(
        and(
          period,
          sql`${events.name} NOT IN ('pageview','section_view','performance','client_error')`,
        ),
      )
      .groupBy(events.name)
      .orderBy(desc(count())),
    db
      .select({ label: events.label, value: count() })
      .from(events)
      .where(and(period, eq(events.name, "section_view")))
      .groupBy(events.label)
      .orderBy(desc(count()))
      .limit(15),
    // Agregación directa por día de Chile: vistas, visitantes únicos y
    // sesiones por día (evita la doble cuenta de visitantes entre horas).
    db
      .select({
        day: dayExpr,
        views: count(),
        visitors: countDistinct(events.visitorId),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(pageviews)
      .groupBy(dayExpr)
      .orderBy(dayExpr),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(gte(events.updatedAt, now - 5 * 60000), eq(events.name, "pageview"))),
    db
      .select({
        label: events.label,
        value: events.value,
        path: events.path,
        device: events.device,
        createdAt: events.createdAt,
      })
      .from(events)
      .where(and(period, eq(events.name, "performance")))
      .orderBy(desc(events.createdAt))
      .limit(10000),
    db
      .select({ session: events.sessionId })
      .from(events)
      .where(pageviews)
      .groupBy(events.sessionId)
      .having(
        sql`count(*) > 1 OR sum(${events.activeSeconds}) >= 10 OR max(${events.scrollDepth}) >= 75`,
      ),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(period, sql`${events.name} IN ('cv_download','email_click','contact_success')`)),
    // Canales: agrupación JS de la procedencia cruda.
    db
      .select({
        source: events.source,
        value: count(),
        sessions: countDistinct(events.sessionId),
      })
      .from(events)
      .where(pageviews)
      .groupBy(events.source),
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
      .where(pageviews)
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
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(pageviews),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(pageviews, gte(events.scrollDepth, 75))),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(period, sql`${events.name} IN ('cv_download','email_click','outbound_click')`)),
    db
      .select({ value: countDistinct(events.sessionId) })
      .from(events)
      .where(and(period, eq(events.name, "contact_success"))),
    db
      .select({ day: dayExpr, value: count() })
      .from(events)
      .where(and(period, eq(events.name, "client_error")))
      .groupBy(dayExpr)
      .orderBy(dayExpr),
  ]);
  const [errors] = await db
    .select({ value: count() })
    .from(events)
    .where(and(period, eq(events.name, "client_error")));
  const dayKeys = range.dayKeys.length ? range.dayKeys : chileDayRange(start, end);
  const vitals = ["LCP", "INP", "CLS", "TTFB", "FCP"].map((label) => {
    const values = vitalRows.filter((item) => item.label === label).map((item) => item.value);
    return { label, samples: values.length, p75: percentile(values) };
  });
  const campaignConversionsByLabel = new Map(
    campaignConversions.map((row) => [row.label, row.conversions]),
  );
  const campaigns = campaignTotals.map((row) => ({
    label: row.label,
    value: row.value,
    sessions: row.sessions,
    conversions: campaignConversionsByLabel.get(row.label) ?? 0,
    rate: row.sessions
      ? ((campaignConversionsByLabel.get(row.label) ?? 0) / row.sessions) * 100
      : null,
  }));
  return {
    range: { mode: range.mode, days: range.days, from: range.from, to: range.to },
    dayKeys,
    current,
    previous,
    pages,
    sources,
    devices,
    browsers,
    countries,
    campaigns,
    channels: buildChannels(channelRows),
    scrollmap: scrollRows,
    entries,
    exits,
    funnel: buildFunnel([
      funnelTotal[0]?.value ?? 0,
      funnelScroll[0]?.value ?? 0,
      funnelIntent[0]?.value ?? 0,
      funnelContact[0]?.value ?? 0,
    ]),
    actions,
    sections,
    daily: buildDailySeries(dayKeys, dailyRows),
    live: live[0]?.value ?? 0,
    errors: errors?.value ?? 0,
    vitals,
    performanceSamples: buildPerformanceSamples(vitalRows),
    dailyErrors: dailyErrorRows.map((row) => ({ day: row.day, count: Number(row.value ?? 0) })),
    vitalSampleCapped: vitalRows.length === 10000,
    engagementRate: current.sessions ? (engaged.length / current.sessions) * 100 : null,
    conversionRate: current.sessions ? ((converted[0]?.value ?? 0) / current.sessions) * 100 : null,
    averageSeconds: current.views ? current.active / current.views : null,
  };
}
