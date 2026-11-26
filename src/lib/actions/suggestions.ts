"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireAdminSession } from "@/lib/admin-session";
import { applySuggestion, generateAiSuggestions, rejectSuggestion } from "@/lib/ai-suggestions";
import { audit } from "@/lib/audit";
import { idOrThrow } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";

/**
 * Acciones del panel para "Mejora IA": generar propuestas, aplicarlas (con
 * anti-drift y whitelist) o descartarlas. Nada se publica sin esta sesión.
 */

// Etiqueta de caché pública por tabla (templates no se sirven en el sitio: sin webhook).
const TAG_BY_TARGET: Record<
  string,
  | "settings"
  | "projects"
  | "courses"
  | "experience"
  | "education"
  | "certifications"
  | "skills"
  | "languages"
> = {
  settings: "settings",
  projects: "projects",
  courses: "courses",
  experience: "experience",
  education: "education",
  certifications: "certifications",
  skills: "skills",
  languages: "languages",
};

const ADMIN_PATH_BY_TARGET: Record<string, string> = {
  settings: "/admin/ajustes",
  projects: "/admin/proyectos",
  courses: "/admin/cursos",
  templates: "/admin/plantillas",
  experience: "/admin/experiencia",
  education: "/admin/educacion",
  certifications: "/admin/educacion",
  skills: "/admin/habilidades",
  languages: "/admin/educacion",
};

export async function generateSuggestions() {
  const user = await requireAdminSession();
  const db = await getDb();
  let result: Awaited<ReturnType<typeof generateAiSuggestions>>;
  try {
    result = await generateAiSuggestions(db, {
      log: (message) => console.log(JSON.stringify({ level: "info", msg: message })),
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestions generate failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    await audit({
      userEmail: user.email,
      action: "solicitó",
      entity: "sugerencias IA",
      detail: "generar (falló)",
      event: "ai.suggestions_error",
    });
    redirect("/admin/sugerencias?error=generate");
  }
  if (!result.configured) {
    redirect("/admin/sugerencias?error=unconfigured");
  }
  await audit({
    userEmail: user.email,
    action: "generó",
    entity: "sugerencias IA",
    detail: `${result.created} nuevas`,
    event: "ai.suggestions_generated",
    after: {
      created: result.created,
      rejected: result.rejected,
      skippedPending: result.skippedPending,
    },
  });
  redirect(`/admin/sugerencias?generated=${result.created}`);
}

type ApplyResult = Awaited<ReturnType<typeof applySuggestion>>;

/** Aplica la sugerencia; si lanza, registra el error y redirige. */
async function aplicarORedirigir(
  db: Awaited<ReturnType<typeof getDb>>,
  id: number,
  email: string,
): Promise<ApplyResult> {
  try {
    return await applySuggestion(db, id, email);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestion apply failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    redirect("/admin/sugerencias?error=apply");
  }
}

/** Rechazo: por deriva se audita y se avisa; cualquier otro motivo es error. */
async function redirigirRechazo(reason: string, email: string, id: number): Promise<never> {
  if (reason === "stale") {
    await audit({
      userEmail: email,
      action: "descartó por deriva",
      entity: "sugerencia IA",
      detail: `#${id}`,
      event: "ai.suggestion_stale",
    });
    redirect("/admin/sugerencias?stale=1");
  }
  redirect("/admin/sugerencias?error=apply");
}

export async function applySuggestionAction(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/sugerencias");
  const db = await getDb();
  const result = await aplicarORedirigir(db, id, user.email);
  if (!result.ok) return redirigirRechazo(result.reason, user.email, id);

  const tag = TAG_BY_TARGET[result.target];
  await audit({
    userEmail: user.email,
    action: "aplicó",
    entity: "sugerencia IA",
    detail: `#${id} · ${result.target}.${result.field} — ${result.title}`.slice(0, 300),
    event: "ai.suggestion_applied",
    before: { [result.field]: result.before.slice(0, 1000) },
    after: { [result.field]: result.after.slice(0, 1000) },
  });
  if (tag) await updateTagsWithWebhook(tag);
  revalidatePath("/admin/sugerencias");
  revalidatePath(ADMIN_PATH_BY_TARGET[result.target] ?? "/admin");
  redirect("/admin/sugerencias?applied=1");
}

export async function rejectSuggestionAction(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/sugerencias");
  const db = await getDb();
  let result: Awaited<ReturnType<typeof rejectSuggestion>>;
  try {
    result = await rejectSuggestion(db, id, user.email);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestion reject failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    redirect("/admin/sugerencias?error=reject");
  }
  if (!result.ok) {
    redirect("/admin/sugerencias?error=reject");
  }
  await audit({
    userEmail: user.email,
    action: "descartó",
    entity: "sugerencia IA",
    detail: `#${id} · ${result.target}.${result.field} — ${result.title}`.slice(0, 300),
    event: "ai.suggestion_rejected",
  });
  revalidatePath("/admin/sugerencias");
  redirect("/admin/sugerencias?rejected=1");
}
