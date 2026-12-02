"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { chileLocalToDate } from "@/lib/chile-time";
import { bool, csv, idOrThrow, lines, num, str } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { slugify } from "@/lib/slug";
import { projectSchema } from "@/lib/validation";

/** Acciones de servidor: proyectos del portafolio.
 * Todas exigen sesión válida y dejan registro en la auditoría. */

function parseProjectForm(formData: FormData) {
  const title = str(formData, "title");
  return projectSchema.safeParse({
    title,
    slug: str(formData, "slug") || slugify(title),
    category: str(formData, "category"),
    year: str(formData, "year"),
    summary: str(formData, "summary"),
    outcome: str(formData, "outcome"),
    problem: str(formData, "problem"),
    features: lines(formData, "features"),
    demoUrl: str(formData, "demoUrl"),
    repoUrl: str(formData, "repoUrl"),
    developmentStatus: str(formData, "developmentStatus") || "completado",
    tags: csv(formData, "tags"),
    featured: bool(formData, "featured"),
    status: bool(formData, "published") ? "published" : "draft",
    publishAt: chileLocalToDate(str(formData, "publishAt")),
    sortOrder: num(formData, "sortOrder"),
  });
}

export async function saveProject(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const parsed = parseProjectForm(formData);
  if (!parsed.success) {
    redirect("/admin/proyectos?error=invalid");
  }
  const values = { ...parsed.data, updatedAt: new Date() };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
    await db.update(t.projects).set(values).where(eq(t.projects.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "proyecto",
      detail: values.title,
      event: "content.update_project",
      before,
      after: values,
    });
  } else {
    await db.insert(t.projects).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "proyecto",
      detail: values.title,
      event: "content.create_project",
      after: values,
    });
  }

  revalidatePath("/admin/proyectos");
  await updateTagsWithWebhook("projects");
  redirect("/admin/proyectos?saved=1");
}

export async function deleteProject(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/proyectos");
  const db = await getDb();
  const before = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
  await db.update(t.projects).set({ deletedAt: new Date() }).where(eq(t.projects.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "proyecto",
    detail: `#${id}`,
    event: "content.delete_project",
    before,
  });
  revalidatePath("/admin/proyectos");
  await updateTagsWithWebhook("projects");
  redirect("/admin/proyectos?trashed=1");
}

/** Cambia publicación de un proyecto (published ↔ draft) en un solo clic. */
export async function toggleProjectStatus(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/proyectos");
  const db = await getDb();
  const row = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
  if (!row) redirect("/admin/proyectos?error=missing-id");

  const nextStatus = row.status === "published" ? "draft" : "published";
  await db
    .update(t.projects)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(t.projects.id, id));
  await audit({
    userEmail: user.email,
    action: nextStatus === "published" ? "publicó" : "pasó a borrador",
    entity: "proyecto",
    detail: row.title,
    event: "content.toggle_project_status",
    before: { status: row.status },
    after: { status: nextStatus },
  });
  revalidatePath("/admin/proyectos");
  revalidatePath("/admin");
  await updateTagsWithWebhook("projects");
  redirect("/admin/proyectos?saved=1");
}

/** Destaca o quita un proyecto de la portada en un solo clic. */
export async function toggleProjectFeatured(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/proyectos");
  const db = await getDb();
  const row = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
  if (!row) redirect("/admin/proyectos?error=missing-id");

  const nextFeatured = !row.featured;
  await db
    .update(t.projects)
    .set({ featured: nextFeatured, updatedAt: new Date() })
    .where(eq(t.projects.id, id));
  await audit({
    userEmail: user.email,
    action: nextFeatured ? "destacó" : "quitó destacado",
    entity: "proyecto",
    detail: row.title,
    event: "content.toggle_project_featured",
    before: { featured: row.featured },
    after: { featured: nextFeatured },
  });
  revalidatePath("/admin/proyectos");
  await updateTagsWithWebhook("projects");
  redirect("/admin/proyectos?saved=1");
}

/** Clona un proyecto existente como borrador con slug único para iterar rápido. */
export async function duplicateProject(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/proyectos");
  const db = await getDb();
  const source = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
  if (!source) redirect("/admin/proyectos?error=missing-id");

  const suffix = String(Date.now()).slice(-4);
  const copyTitle = `${source.title} (copia)`.slice(0, 160);
  const copySlug = `${source.slug || slugify(source.title)}-copia-${suffix}`;
  const values = {
    slug: copySlug,
    title: copyTitle,
    category: source.category,
    year: source.year,
    summary: source.summary,
    outcome: source.outcome,
    problem: source.problem,
    features: source.features,
    demoUrl: source.demoUrl,
    repoUrl: source.repoUrl,
    developmentStatus: source.developmentStatus,
    tags: source.tags,
    featured: false,
    status: "draft" as const,
    publishAt: null,
    sortOrder: source.sortOrder + 1,
    updatedAt: new Date(),
  };

  await db.insert(t.projects).values(values);
  await audit({
    userEmail: user.email,
    action: "duplicó",
    entity: "proyecto",
    detail: copyTitle,
    event: "content.duplicate_project",
    after: { sourceId: source.id, slug: copySlug },
  });
  revalidatePath("/admin/proyectos");
  revalidatePath("/admin");
  await updateTagsWithWebhook("projects");
  redirect("/admin/proyectos?duplicated=1");
}
