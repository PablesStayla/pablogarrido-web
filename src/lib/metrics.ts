/**
 * Métricas de negocio para el panel de administración.
 *
 * Proporciona funciones para calcular indicadores clave de negocio:
 * conversión, ingresos, actividad de usuarios, contenido, etc.
 *
 * Todas las funciones leen de la base de datos y manejan errores de forma
 * elegante (retornan valores por defecto si la BD no está disponible).
 */

import { and, count, desc, eq, gte, isNull, isNotNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import {
  analyticsEvents,
  auditLog,
  courses,
  messages,
  projects,
  rateLimits,
  templates,
  users,
} from "@/db/schema";

/**
 * Métricas de conversión de cursos: publicados vs totales, tasa de conversión.
 */
export async function getCourseConversionMetrics(): Promise<{
  totalCourses: number;
  publishedCourses: number;
  totalRevenueClp: number;
  conversionRate: number;
}> {
  try {
    const db = await getDb();

    const [totalCourses] = await db
      .select({ value: count() })
      .from(courses)
      .where(isNull(courses.deletedAt));

    const [publishedCourses] = await db
      .select({ value: count() })
      .from(courses)
      .where(
        and(eq(courses.status, "published"), isNull(courses.deletedAt)),
      );

    const [revenueRow] = await db
      .select({ value: sql`COALESCE(SUM(${courses.priceClp}), 0)` })
      .from(courses)
      .where(eq(courses.status, "published"));

    const totalCoursesVal = totalCourses?.value ?? 0;
    const publishedCoursesVal = publishedCourses?.value ?? 0;
    const conversionRate =
      totalCoursesVal > 0
        ? (publishedCoursesVal / totalCoursesVal) * 100
        : 0;

    return {
      totalCourses: totalCoursesVal,
      publishedCourses: publishedCoursesVal,
      totalRevenueClp: Number(revenueRow?.value ?? 0),
      conversionRate: Math.round(conversionRate * 100) / 100,
    };
  } catch {
    return {
      totalCourses: 0,
      publishedCourses: 0,
      totalRevenueClp: 0,
      conversionRate: 0,
    };
  }
}

/**
 * Métricas de actividad de mensajes: total, leídos, no leídos, tasa de lectura.
 */
export async function getMessageActivityMetrics(): Promise<{
  totalMessages: number;
  unreadMessages: number;
  readMessages: number;
  readRate: number;
}> {
  try {
    const db = await getDb();

    const [total] = await db
      .select({ value: count() })
      .from(messages)
      .where(isNull(messages.deletedAt));

    const [unread] = await db
      .select({ value: count() })
      .from(messages)
      .where(and(eq(messages.read, false), isNull(messages.deletedAt)));

    const [read] = await db
      .select({ value: count() })
      .from(messages)
      .where(and(eq(messages.read, true), isNull(messages.deletedAt)));

    const totalVal = total?.value ?? 0;
    const readRate = totalVal > 0 ? ((read?.value ?? 0) / totalVal) * 100 : 0;

    return {
      totalMessages: totalVal,
      unreadMessages: unread?.value ?? 0,
      readMessages: read?.value ?? 0,
      readRate: Math.round(readRate * 100) / 100,
    };
  } catch {
    return {
      totalMessages: 0,
      unreadMessages: 0,
      readMessages: 0,
      readRate: 0,
    };
  }
}

/**
 * Métricas de contenido: proyectos, experiencia, habilidades, plantillas.
 */
export async function getContentMetrics(): Promise<{
  totalProjects: number;
  featuredProjects: number;
  totalExperience: number;
  totalSkills: number;
  totalTemplates: number;
  publishedTemplates: number;
}> {
  try {
    const db = await getDb();

    const [totalProjects] = await db
      .select({ value: count() })
      .from(projects)
      .where(isNull(projects.deletedAt));

    const [featuredProjects] = await db
      .select({ value: count() })
      .from(projects)
      .where(and(eq(projects.featured, true), isNull(projects.deletedAt)));

    const [totalExperience] = await db
      .select({ value: count() })
      .from(t.experience)
      .where(isNull(t.experience.deletedAt));

    const [totalSkills] = await db
      .select({ value: count() })
      .from(t.skills)
      .where(isNull(t.skills.deletedAt));

    const [totalTemplates] = await db
      .select({ value: count() })
      .from(templates)
      .where(isNull(templates.deletedAt));

    const [publishedTemplates] = await db
      .select({ value: count() })
      .from(templates)
      .where(
        and(eq(templates.status, "published"), isNull(templates.deletedAt)),
      );

    return {
      totalProjects: totalProjects?.value ?? 0,
      featuredProjects: featuredProjects?.value ?? 0,
      totalExperience: totalExperience?.value ?? 0,
      totalSkills: totalSkills?.value ?? 0,
      totalTemplates: totalTemplates?.value ?? 0,
      publishedTemplates: publishedTemplates?.value ?? 0,
    };
  } catch {
    return {
      totalProjects: 0,
      featuredProjects: 0,
      totalExperience: 0,
      totalSkills: 0,
      totalTemplates: 0,
      publishedTemplates: 0,
    };
  }
}

/**
 * Métricas de auditoría: acciones por tipo, usuarios activos, eventos recientes.
 */
export async function getAuditMetrics(): Promise<{
  totalActions: number;
  uniqueUsers: number;
  actionsLast24h: number;
  topActions: Array<{ action: string; count: number }>;
}> {
  try {
    const db = await getDb();
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;

    const [totalActions] = await db.select({ value: count() }).from(auditLog);

    const [uniqueUsers] = await db
      .select({ value: count(sql`DISTINCT ${auditLog.userEmail}`) })
      .from(auditLog);

    const [actionsLast24h] = await db
      .select({ value: count() })
      .from(auditLog)
      .where(gte(auditLog.createdAt, new Date(last24h)));

    const topActionsRows = await db
      .select({
        action: auditLog.action,
        count: count(),
      })
      .from(auditLog)
      .groupBy(auditLog.action)
      .orderBy(desc(count()))
      .limit(5);

    return {
      totalActions: totalActions?.value ?? 0,
      uniqueUsers: uniqueUsers?.value ?? 0,
      actionsLast24h: actionsLast24h?.value ?? 0,
      topActions: topActionsRows.map((r) => ({
        action: r.action,
        count: r.count,
      })),
    };
  } catch {
    return {
      totalActions: 0,
      uniqueUsers: 0,
      actionsLast24h: 0,
      topActions: [],
    };
  }
}

/**
 * Métricas de rate limiting: claves activas, peticiones totales.
 */
export async function getRateLimitMetrics(): Promise<{
  activeKeys: number;
  totalRequests: number;
  blockedRequests: number;
}> {
  try {
    const db = await getDb();

    const [activeKeys] = await db
      .select({ value: count() })
      .from(rateLimits);

    const [totalRequests] = await db
      .select({ value: sql`COALESCE(SUM(${rateLimits.count}), 0)` })
      .from(rateLimits);

    return {
      activeKeys: activeKeys?.value ?? 0,
      totalRequests: Number(totalRequests?.value ?? 0),
      blockedRequests: 0,
    };
  } catch {
    return {
      activeKeys: 0,
      totalRequests: 0,
      blockedRequests: 0,
    };
  }
}

/**
 * Todas las métricas de negocio agrupadas para el dashboard de admin.
 */
export async function getAllBusinessMetrics(): Promise<{
  courseConversion: Awaited<ReturnType<typeof getCourseConversionMetrics>>;
  messageActivity: Awaited<ReturnType<typeof getMessageActivityMetrics>>;
  content: Awaited<ReturnType<typeof getContentMetrics>>;
  audit: Awaited<ReturnType<typeof getAuditMetrics>>;
  rateLimit: Awaited<ReturnType<typeof getRateLimitMetrics>>;
}> {
  const [courseConversion, messageActivity, content, audit, rateLimit] =
    await Promise.all([
      getCourseConversionMetrics(),
      getMessageActivityMetrics(),
      getContentMetrics(),
      getAuditMetrics(),
      getRateLimitMetrics(),
    ]);

  return { courseConversion, messageActivity, content, audit, rateLimit };
}
