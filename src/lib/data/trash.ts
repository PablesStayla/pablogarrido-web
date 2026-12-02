import { count, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { firstCount } from "@/lib/data/shared";
import type { TrashTable } from "@/lib/trash";

export type TrashEntry = {
  table: TrashTable;
  id: number;
  title: string;
  detail: string;
  deletedAt: Date;
};

const deletedDate = (value: Date | null): Date => value ?? new Date(0);

function mapEntry(
  table: TrashTable,
  row: { id: number; deletedAt: Date | null },
  title: string,
  detail: string,
): TrashEntry {
  return { table, id: row.id, title, detail, deletedAt: deletedDate(row.deletedAt) };
}

/** Elementos en la papelera, del borrado más reciente al más antiguo. */
export async function adminTrash(): Promise<TrashEntry[]> {
  const db = await getDb();
  const [projects, courses, templates, experience, education, certifications, skills, languages] =
    await Promise.all([
      db.select().from(t.projects).where(isNotNull(t.projects.deletedAt)),
      db.select().from(t.courses).where(isNotNull(t.courses.deletedAt)),
      db.select().from(t.templates).where(isNotNull(t.templates.deletedAt)),
      db.select().from(t.experience).where(isNotNull(t.experience.deletedAt)),
      db.select().from(t.education).where(isNotNull(t.education.deletedAt)),
      db.select().from(t.certifications).where(isNotNull(t.certifications.deletedAt)),
      db.select().from(t.skills).where(isNotNull(t.skills.deletedAt)),
      db.select().from(t.languages).where(isNotNull(t.languages.deletedAt)),
    ]);

  const entries: TrashEntry[] = [
    ...projects.map((r) => mapEntry("project", r, r.title, `${r.category} · ${r.year}`)),
    ...courses.map((r) => mapEntry("course", r, r.title, r.slug)),
    ...templates.map((r) => mapEntry("template", r, r.title, r.slug)),
    ...experience.map((r) => mapEntry("experience", r, r.role, r.company)),
    ...education.map((r) => mapEntry("education", r, r.degree, r.school)),
    ...certifications.map((r) => mapEntry("certification", r, r.name, "")),
    ...skills.map((r) => mapEntry("skill", r, r.name, r.kind === "area" ? "Área" : "Software")),
    ...languages.map((r) => mapEntry("language", r, r.name, r.level)),
  ];

  return entries.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

export async function adminTrashCount(): Promise<number> {
  const db = await getDb();
  const rows = await Promise.all([
    db.select({ value: count() }).from(t.projects).where(isNotNull(t.projects.deletedAt)),
    db.select({ value: count() }).from(t.courses).where(isNotNull(t.courses.deletedAt)),
    db.select({ value: count() }).from(t.templates).where(isNotNull(t.templates.deletedAt)),
    db.select({ value: count() }).from(t.experience).where(isNotNull(t.experience.deletedAt)),
    db.select({ value: count() }).from(t.education).where(isNotNull(t.education.deletedAt)),
    db
      .select({ value: count() })
      .from(t.certifications)
      .where(isNotNull(t.certifications.deletedAt)),
    db.select({ value: count() }).from(t.skills).where(isNotNull(t.skills.deletedAt)),
    db.select({ value: count() }).from(t.languages).where(isNotNull(t.languages.deletedAt)),
  ]);
  return rows.reduce((total, row) => total + firstCount(row), 0);
}
