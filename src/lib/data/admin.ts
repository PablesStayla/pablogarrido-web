import { and, asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { countPendingSuggestions, listSuggestions } from "@/lib/ai-suggestions";
import { parseVersionDiff, type VersionRecord } from "@/lib/content-history";
import { firstCount, likeTerm, type PublishStatus, publishStatusFilter } from "@/lib/data/shared";

export async function adminSessionEpoch(email: string): Promise<number | null> {
  const db = await getDb();
  const row = (
    await db
      .select({ epoch: t.users.sessionEpoch })
      .from(t.users)
      .where(eq(t.users.email, email))
      .limit(1)
  )[0];
  return row ? row.epoch : null;
}

export async function adminDashboardStats() {
  const db = await getDb();
  const [projects, experienceRows, total, read, certifications, skills] = await Promise.all([
    db.select({ value: count() }).from(t.projects).where(isNull(t.projects.deletedAt)),
    db.select({ value: count() }).from(t.experience).where(isNull(t.experience.deletedAt)),
    db.select({ value: count() }).from(t.messages),
    db.select({ value: count() }).from(t.messages).where(eq(t.messages.read, true)),
    db.select({ value: count() }).from(t.certifications).where(isNull(t.certifications.deletedAt)),
    db.select({ value: count() }).from(t.skills).where(isNull(t.skills.deletedAt)),
  ]);
  const totalMessages = firstCount(total);
  return {
    projects: firstCount(projects),
    experience: firstCount(experienceRows),
    messages: totalMessages,
    unreadMessages: totalMessages - firstCount(read),
    certifications: firstCount(certifications),
    skills: firstCount(skills),
  };
}

export async function adminRecentMessages(limit = 5) {
  const db = await getDb();
  return db.select().from(t.messages).orderBy(desc(t.messages.createdAt)).limit(limit);
}

export async function adminAllMessages({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? or(
        ilike(t.messages.name, likeTerm(term)),
        ilike(t.messages.email, likeTerm(term)),
        ilike(t.messages.body, likeTerm(term)),
      )
    : undefined;
  return db.select().from(t.messages).where(where).orderBy(desc(t.messages.createdAt));
}

export async function adminUnreadMessageCount() {
  const db = await getDb();
  const rows = await db
    .select({ value: count() })
    .from(t.messages)
    .where(eq(t.messages.read, false));
  return firstCount(rows);
}

export async function adminAuditLog({
  page = 1,
  action = "",
}: {
  page?: number;
  action?: string;
} = {}) {
  const db = await getDb();
  const perPage = 25;
  const where = action ? eq(t.auditLog.action, action) : undefined;

  const total = firstCount(await db.select({ value: count() }).from(t.auditLog).where(where));
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, page), pageCount);

  const rows = await db
    .select()
    .from(t.auditLog)
    .where(where)
    .orderBy(desc(t.auditLog.createdAt))
    .limit(perPage)
    .offset((current - 1) * perPage);

  return { rows, total, page: current, pageCount };
}

export async function adminDistinctAuditActions(): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ action: t.auditLog.action })
    .from(t.auditLog)
    .orderBy(asc(t.auditLog.action));
  return rows.map((row) => row.action);
}

function projectSearchFilter(query: string) {
  const term = query.trim();
  if (!term) return undefined;
  return or(
    ilike(t.projects.title, likeTerm(term)),
    ilike(t.projects.category, likeTerm(term)),
    ilike(t.projects.summary, likeTerm(term)),
    sql`${t.projects.tags}::text ILIKE ${likeTerm(term)}`,
  );
}

function projectOrderBy(sort: "manual" | "recent") {
  return sort === "recent"
    ? [desc(t.projects.updatedAt), desc(t.projects.id)]
    : [asc(t.projects.sortOrder), asc(t.projects.id)];
}

export async function adminAllProjects({
  query = "",
  sort = "manual",
  status,
}: {
  query?: string;
  sort?: "manual" | "recent";
  status?: PublishStatus;
} = {}) {
  const db = await getDb();
  const filters = [
    isNull(t.projects.deletedAt),
    publishStatusFilter(status, t.projects.status, t.projects.publishAt),
    projectSearchFilter(query),
  ].filter(Boolean);
  return db
    .select()
    .from(t.projects)
    .where(and(...filters))
    .orderBy(...projectOrderBy(sort));
}

export async function adminAllExperience({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? and(
        isNull(t.experience.deletedAt),
        or(
          ilike(t.experience.role, likeTerm(term)),
          ilike(t.experience.company, likeTerm(term)),
          ilike(t.experience.period, likeTerm(term)),
          sql`${t.experience.highlights}::text ILIKE ${likeTerm(term)}`,
        ),
      )
    : isNull(t.experience.deletedAt);
  return db
    .select()
    .from(t.experience)
    .where(where)
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id));
}

export async function adminAllEducation({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? and(
        isNull(t.education.deletedAt),
        or(
          ilike(t.education.degree, likeTerm(term)),
          ilike(t.education.school, likeTerm(term)),
          ilike(t.education.note, likeTerm(term)),
          ilike(t.education.period, likeTerm(term)),
        ),
      )
    : isNull(t.education.deletedAt);
  return db
    .select()
    .from(t.education)
    .where(where)
    .orderBy(asc(t.education.sortOrder), asc(t.education.id));
}

export async function adminAllCertifications() {
  const db = await getDb();
  return db
    .select()
    .from(t.certifications)
    .where(isNull(t.certifications.deletedAt))
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id));
}

export async function adminAllSkills() {
  const db = await getDb();
  return db
    .select()
    .from(t.skills)
    .where(isNull(t.skills.deletedAt))
    .orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
}

export async function adminAllLanguages() {
  const db = await getDb();
  return db
    .select()
    .from(t.languages)
    .where(isNull(t.languages.deletedAt))
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

export async function adminGetSettings() {
  const db = await getDb();
  return (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
}

// La búsqueda global vive en su propio módulo; se reexporta para no cambiar la API.
export { adminGlobalSearch, type GlobalSearchHit } from "@/lib/data/global-search";

export type ContentVersion = {
  id: number;
  userEmail: string;
  action: string;
  entity: string;
  detail: string;
  event: string;
  createdAt: Date;
  before: VersionRecord | null;
  after: VersionRecord | null;
};

type AuditRow = typeof t.auditLog.$inferSelect;

function mapContentVersion(row: AuditRow): ContentVersion {
  return {
    id: row.id,
    userEmail: row.userEmail,
    action: row.action,
    entity: row.entity,
    detail: row.detail,
    event: row.event,
    createdAt: row.createdAt,
    ...parseVersionDiff(row.diff),
  };
}

function filterVersionsByTarget(
  versions: ContentVersion[],
  targetId: number | undefined,
  limit: number,
): ContentVersion[] {
  if (!targetId) return versions;
  return versions.filter((v) => Number(v.before?.id) === targetId).slice(0, limit);
}

/** Versiones de contenido derivadas de `audit_log` (las más recientes primero). */
export async function adminContentHistory({
  entity,
  targetId,
  limit = 40,
}: {
  entity?: string;
  targetId?: number;
  limit?: number;
} = {}): Promise<ContentVersion[]> {
  const db = await getDb();
  const where = entity ? eq(t.auditLog.entity, entity) : sql`${t.auditLog.event} LIKE 'content.%'`;
  const rows = await db
    .select()
    .from(t.auditLog)
    .where(where)
    .orderBy(desc(t.auditLog.createdAt))
    .limit(targetId ? 200 : limit);
  return filterVersionsByTarget(rows.map(mapContentVersion), targetId, limit);
}

export async function adminContentVersion(id: number): Promise<ContentVersion | null> {
  const db = await getDb();
  const row = (await db.select().from(t.auditLog).where(eq(t.auditLog.id, id)).limit(1))[0];
  return row ? mapContentVersion(row) : null;
}

export async function adminPendingSuggestionCount(): Promise<number> {
  const db = await getDb();
  return countPendingSuggestions(db);
}

export async function adminListSuggestions(
  status: "pending" | "applied" | "rejected" | "stale" = "pending",
  limit = 50,
) {
  const db = await getDb();
  return listSuggestions(db, { status, limit });
}
