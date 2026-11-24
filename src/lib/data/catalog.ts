import { and, asc, count, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import {
  cachePublic,
  firstCount,
  likeTerm,
  PUBLIC_DATA_TTL,
  type PublishStatus,
  publishStatusFilter,
  visibleNowFilter,
} from "@/lib/data/shared";
import {
  fallbackCourseBySlug,
  fallbackPublishedCourses,
  fallbackPublishedTemplates,
  isUnconfiguredDatabaseError,
} from "@/lib/fallback-content";
import { quiet } from "@/lib/log";

export type CourseRow = typeof t.courses.$inferSelect;
export type LessonRow = typeof t.lessons.$inferSelect;
export type TemplateRow = typeof t.templates.$inferSelect;

export async function adminAllCourses({
  query = "",
  status,
}: {
  query?: string;
  status?: PublishStatus;
} = {}): Promise<CourseRow[]> {
  const db = await getDb();
  const term = query.trim();
  const filters = [
    isNull(t.courses.deletedAt),
    publishStatusFilter(status, t.courses.status, t.courses.publishAt),
    term
      ? or(
          ilike(t.courses.title, likeTerm(term)),
          ilike(t.courses.slug, likeTerm(term)),
          ilike(t.courses.summary, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  return db
    .select()
    .from(t.courses)
    .where(and(...filters))
    .orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
}

export async function adminGetCourse(id: number): Promise<CourseRow | undefined> {
  const db = await getDb();
  return (
    await db
      .select()
      .from(t.courses)
      .where(and(eq(t.courses.id, id), isNull(t.courses.deletedAt)))
      .limit(1)
  )[0];
}

export async function adminCourseLessons(courseId: number): Promise<LessonRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(t.lessons)
    .where(and(eq(t.lessons.courseId, courseId), isNull(t.lessons.deletedAt)))
    .orderBy(asc(t.lessons.sortOrder), asc(t.lessons.id));
}

export async function adminAllTemplates({
  query = "",
  status,
}: {
  query?: string;
  status?: PublishStatus;
} = {}): Promise<TemplateRow[]> {
  const db = await getDb();
  const term = query.trim();
  const filters = [
    isNull(t.templates.deletedAt),
    publishStatusFilter(status, t.templates.status, t.templates.publishAt),
    term
      ? or(
          ilike(t.templates.title, likeTerm(term)),
          ilike(t.templates.slug, likeTerm(term)),
          ilike(t.templates.descriptionMd, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  return db
    .select()
    .from(t.templates)
    .where(and(...filters))
    .orderBy(asc(t.templates.sortOrder), asc(t.templates.id));
}

export async function adminDraftCounts() {
  const db = await getDb();
  const [projects, courses, templates] = await Promise.all([
    db
      .select({ value: count() })
      .from(t.projects)
      .where(and(eq(t.projects.status, "draft"), isNull(t.projects.deletedAt))),
    db
      .select({ value: count() })
      .from(t.courses)
      .where(and(eq(t.courses.status, "draft"), isNull(t.courses.deletedAt))),
    db
      .select({ value: count() })
      .from(t.templates)
      .where(and(eq(t.templates.status, "draft"), isNull(t.templates.deletedAt))),
  ]);
  return {
    projects: firstCount(projects),
    courses: firstCount(courses),
    templates: firstCount(templates),
  };
}

const publishedCoursesQuery = cachePublic(
  async () => {
    const db = await getDb();
    return db
      .select()
      .from(t.courses)
      .where(visibleNowFilter(t.courses.status, t.courses.deletedAt, t.courses.publishAt))
      .orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
  },
  ["published-courses"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getPublishedCourses = cache(async (): Promise<CourseRow[]> => {
  try {
    return await publishedCoursesQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackPublishedCourses();
    quiet(error, "getPublishedCourses");
    return [];
  }
});

const courseBySlugQuery = cachePublic(
  async (slug: string): Promise<CourseRow | undefined> => {
    const db = await getDb();
    return (
      await db
        .select()
        .from(t.courses)
        .where(
          and(
            eq(t.courses.slug, slug),
            visibleNowFilter(t.courses.status, t.courses.deletedAt, t.courses.publishAt),
          ),
        )
        .limit(1)
    )[0];
  },
  ["course-by-slug"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getCourseBySlug = cache(async (slug: string): Promise<CourseRow | undefined> => {
  try {
    return await courseBySlugQuery(slug);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackCourseBySlug(slug);
    quiet(error, "getCourseBySlug");
    return undefined;
  }
});

const publishedTemplatesQuery = cachePublic(
  async () => {
    const db = await getDb();
    return db
      .select()
      .from(t.templates)
      .where(visibleNowFilter(t.templates.status, t.templates.deletedAt, t.templates.publishAt))
      .orderBy(asc(t.templates.sortOrder), asc(t.templates.id));
  },
  ["published-templates"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getPublishedTemplates = cache(async (): Promise<TemplateRow[]> => {
  try {
    return await publishedTemplatesQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackPublishedTemplates();
    quiet(error, "getPublishedTemplates");
    return [];
  }
});

/** Filas visibles para cobrar: el checkout nunca confía en el navegador. */
export async function getPurchasableCourses(ids: number[]): Promise<CourseRow[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  return db
    .select()
    .from(t.courses)
    .where(
      and(
        inArray(t.courses.id, ids),
        visibleNowFilter(t.courses.status, t.courses.deletedAt, t.courses.publishAt),
      ),
    );
}

export async function getPurchasableTemplates(ids: number[]): Promise<TemplateRow[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  return db
    .select()
    .from(t.templates)
    .where(
      and(
        inArray(t.templates.id, ids),
        visibleNowFilter(t.templates.status, t.templates.deletedAt, t.templates.publishAt),
      ),
    );
}
