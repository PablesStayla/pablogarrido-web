import { count, isNull, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { adminAllProjects, adminGetSettings } from "@/lib/data/admin";
import { adminAllCourses, adminAllTemplates } from "@/lib/data/catalog";
import { firstCount } from "@/lib/data/shared";
import { runSeoAudit, type SeoAuditReport } from "@/lib/seo/audit";

export type TableCountStat = {
  key: string;
  label: string;
  count: number | null;
  href?: string;
};

export type IntegrationStatus = {
  id: string;
  label: string;
  configured: boolean;
  detail: string;
};

export type SystemDiagnostics = {
  dbOk: boolean;
  dbLatencyMs: number | null;
  tables: TableCountStat[];
  integrations: IntegrationStatus[];
  assistantChunks: number;
  analyticsEvents: number;
  rateLimitBuckets: number;
};

async function safeCount(query: Promise<Array<{ value: number }>>): Promise<number | null> {
  try {
    return firstCount(await query);
  } catch {
    return null;
  }
}

async function safeZeroCount(query: Promise<Array<{ value: number }>>): Promise<number> {
  return (await safeCount(query)) ?? 0;
}

function envPresent(name: string): boolean {
  const value = process.env[name];
  return typeof value === "string" && value.trim().length > 0;
}

function mpIntegrationStatus(): IntegrationStatus {
  const mpToken = envPresent("MP_ACCESS_TOKEN");
  const mpWebhook = envPresent("MP_WEBHOOK_SECRET");
  const sandbox = process.env.MP_SANDBOX === "1" || process.env.MP_SANDBOX === "true";
  if (!mpToken) {
    return {
      id: "mp",
      label: "Mercado Pago Checkout Pro",
      configured: false,
      detail: "Desactivado (sin MP_ACCESS_TOKEN)",
    };
  }
  const detail = !mpWebhook
    ? "Falta MP_WEBHOOK_SECRET para confirmar pagos"
    : sandbox
      ? "Activo en modo sandbox"
      : "Activo en modo producción";
  return { id: "mp", label: "Mercado Pago Checkout Pro", configured: mpWebhook, detail };
}

function assistantIntegrationStatus(chunkCount: number): IntegrationStatus {
  const llmKey = envPresent("LLM_API_KEY");
  if (!llmKey) {
    return {
      id: "assistant",
      label: "Asistente IA + RAG",
      configured: false,
      detail: "Modo recuperación local (sin LLM_API_KEY)",
    };
  }
  const configured = chunkCount > 0;
  return {
    id: "assistant",
    label: "Asistente IA + RAG",
    configured,
    detail: configured
      ? `${chunkCount} fragmento(s) indexados en assistant_chunks`
      : "LLM activo, falta reindexar assistant_chunks",
  };
}

type ToggleSpec = {
  id: string;
  label: string;
  configured: boolean;
  onDetail: string;
  offDetail: string;
};

function toggleStatus(spec: ToggleSpec): IntegrationStatus {
  return {
    id: spec.id,
    label: spec.label,
    configured: spec.configured,
    detail: spec.configured ? spec.onDetail : spec.offDetail,
  };
}

function hasBothEnv(a: string, b: string): boolean {
  return envPresent(a) && envPresent(b);
}

function hasAnyEnv(a: string, b: string): boolean {
  return envPresent(a) || envPresent(b);
}

function buildIntegrationList(chunkCount: number): IntegrationStatus[] {
  return [
    mpIntegrationStatus(),
    assistantIntegrationStatus(chunkCount),
    toggleStatus({
      id: "ai-suggest",
      label: "Mejora IA editorial",
      configured: hasAnyEnv("AI_SUGGEST_API_KEY", "LLM_API_KEY"),
      onDetail: "Listo para generar propuestas con aprobación humana",
      offDetail: "Sin clave (AI_SUGGEST_API_KEY / LLM_API_KEY)",
    }),
    toggleStatus({
      id: "cache-webhook",
      label: "Invalidación de caché admin → web",
      configured: hasBothEnv("CACHE_REVALIDATE_SECRET", "WEB_ORIGIN"),
      onDetail: "Webhook HMAC activo hacia el sitio público",
      offDetail: "Modo TTL de 300 s (falta CACHE_REVALIDATE_SECRET o WEB_ORIGIN)",
    }),
    toggleStatus({
      id: "totp",
      label: "Segundo factor MFA (TOTP)",
      configured: envPresent("ADMIN_TOTP_SECRET"),
      onDetail: "Exigido al iniciar sesión en el panel",
      offDetail: "Opcional (login solo con contraseña)",
    }),
    toggleStatus({
      id: "upstash",
      label: "Rate-limit externo (Upstash Redis)",
      configured: hasBothEnv("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"),
      onDetail: "Activo sobre Upstash Redis",
      offDetail: "Usando tabla rate_limits en PostgreSQL",
    }),
    toggleStatus({
      id: "cron",
      label: "Autenticación de crons (CRON_SECRET)",
      configured: envPresent("CRON_SECRET"),
      onDetail: "Rutas /api/cron/* protegidas con Bearer",
      offDetail: "Sin CRON_SECRET configurado",
    }),
    toggleStatus({
      id: "sentry",
      label: "Observabilidad Sentry",
      configured: envPresent("NEXT_PUBLIC_SENTRY_DSN"),
      onDetail: "DSN configurado (túnel /monitoring)",
      offDetail: "Inerte (logs estructurados locales)",
    }),
  ];
}

async function pingDb(): Promise<{ ok: boolean; latencyMs: number | null }> {
  const start = Date.now();
  try {
    const db = await getDb();
    await db.execute(sql`select 1`);
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: null };
  }
}

type CountQuery = Promise<Array<{ value: number }>>;
type TableSpec = {
  key: string;
  label: string;
  href?: string;
  query: (db: Db) => CountQuery;
};

const activeCount = (db: Db, table: { deletedAt: Parameters<typeof isNull>[0] } & PgTable) =>
  db.select({ value: count() }).from(table).where(isNull(table.deletedAt));
const totalCount = (db: Db, table: PgTable) => db.select({ value: count() }).from(table);

/** Tablas que muestra el panel de sistema, en orden; las activas excluyen la papelera. */
const TABLE_SPECS: TableSpec[] = [
  {
    key: "projects",
    label: "Proyectos activos",
    href: "/admin/proyectos",
    query: (db) => activeCount(db, t.projects),
  },
  {
    key: "courses",
    label: "Cursos activos",
    href: "/admin/cursos",
    query: (db) => activeCount(db, t.courses),
  },
  {
    key: "lessons",
    label: "Lecciones activas",
    href: "/admin/cursos",
    query: (db) => activeCount(db, t.lessons),
  },
  {
    key: "templates",
    label: "Plantillas activas",
    href: "/admin/plantillas",
    query: (db) => activeCount(db, t.templates),
  },
  {
    key: "messages",
    label: "Mensajes de contacto",
    href: "/admin/mensajes",
    query: (db) => totalCount(db, t.messages),
  },
  {
    key: "purchases",
    label: "Compras registradas",
    href: "/admin/ventas",
    query: (db) => totalCount(db, t.purchases),
  },
  {
    key: "payment_events",
    label: "Webhooks de pago",
    href: "/admin/ventas",
    query: (db) => totalCount(db, t.paymentEvents),
  },
  {
    key: "analytics_events",
    label: "Eventos de analítica",
    href: "/admin/analitica",
    query: (db) => totalCount(db, t.analyticsEvents),
  },
  {
    key: "assistant_chunks",
    label: "Fragmentos RAG",
    query: (db) => totalCount(db, t.assistantChunks),
  },
  {
    key: "ai_suggestions",
    label: "Sugerencias IA",
    href: "/admin/sugerencias",
    query: (db) => totalCount(db, t.aiSuggestions),
  },
  {
    key: "audit_log",
    label: "Registros de auditoría",
    href: "/admin/auditoria",
    query: (db) => totalCount(db, t.auditLog),
  },
  {
    key: "rate_limits",
    label: "Ventanas rate-limit",
    query: (db) => totalCount(db, t.rateLimits),
  },
];

export async function collectTableCounts(db: Db) {
  const counts = await Promise.all(TABLE_SPECS.map((spec) => safeCount(spec.query(db))));
  const tables: TableCountStat[] = TABLE_SPECS.map(({ key, label, href }, i) => ({
    key,
    label,
    count: counts[i],
    ...(href ? { href } : {}),
  }));
  const countOf = (key: string) => counts[TABLE_SPECS.findIndex((spec) => spec.key === key)] ?? 0;
  return {
    tables,
    assistantChunks: countOf("assistant_chunks"),
    analyticsEvents: countOf("analytics_events"),
    rateLimitBuckets: countOf("rate_limits"),
  };
}

/** Diagnóstico operativo del panel: salud de BD, volumen por tabla y estado de integraciones. */
export async function adminSystemDiagnostics(): Promise<SystemDiagnostics> {
  const ping = await pingDb();
  if (!ping.ok) {
    return {
      dbOk: false,
      dbLatencyMs: null,
      tables: [],
      integrations: buildIntegrationList(0),
      assistantChunks: 0,
      analyticsEvents: 0,
      rateLimitBuckets: 0,
    };
  }
  const counts = await collectTableCounts(await getDb());
  return {
    dbOk: true,
    dbLatencyMs: ping.latencyMs,
    tables: counts.tables,
    integrations: buildIntegrationList(counts.assistantChunks),
    assistantChunks: counts.assistantChunks,
    analyticsEvents: counts.analyticsEvents,
    rateLimitBuckets: counts.rateLimitBuckets,
  };
}

async function collectCvCounts(db: Db) {
  const [experience, education, certifications, skills, languages] = await Promise.all([
    safeZeroCount(
      db.select({ value: count() }).from(t.experience).where(isNull(t.experience.deletedAt)),
    ),
    safeZeroCount(
      db.select({ value: count() }).from(t.education).where(isNull(t.education.deletedAt)),
    ),
    safeZeroCount(
      db
        .select({ value: count() })
        .from(t.certifications)
        .where(isNull(t.certifications.deletedAt)),
    ),
    safeZeroCount(db.select({ value: count() }).from(t.skills).where(isNull(t.skills.deletedAt))),
    safeZeroCount(
      db.select({ value: count() }).from(t.languages).where(isNull(t.languages.deletedAt)),
    ),
  ]);
  return { experience, education, certifications, skills, languages };
}

function countLessonsByCourse(rows: Array<{ courseId: number }>): Map<number, number> {
  const map = new Map<number, number>();
  for (const row of rows) {
    map.set(row.courseId, (map.get(row.courseId) ?? 0) + 1);
  }
  return map;
}

/** Recolecta todo el contenido publicado y ejecuta la auditoría determinística SEO. */
export async function adminSeoAuditReport(): Promise<SeoAuditReport> {
  const db = await getDb();
  const [settings, projects, courses, templates, lessonRows, cvCounts] = await Promise.all([
    adminGetSettings(),
    adminAllProjects(),
    adminAllCourses(),
    adminAllTemplates(),
    db.select({ courseId: t.lessons.courseId }).from(t.lessons).where(isNull(t.lessons.deletedAt)),
    collectCvCounts(db),
  ]);
  const lessonCounts = countLessonsByCourse(lessonRows);
  return runSeoAudit({
    settings,
    projects,
    courses: courses.map((course) => ({
      ...course,
      lessonCount: lessonCounts.get(course.id) ?? 0,
    })),
    templates,
    cvCounts,
  });
}
