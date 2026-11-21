import { requireAdminSession } from "@/lib/admin-session";
import {
  adminAllCertifications,
  adminAllCourses,
  adminAllEducation,
  adminAllExperience,
  adminAllLanguages,
  adminAllProjects,
  adminAllSkills,
  adminAllTemplates,
  adminGetSettings,
} from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Exportación completa del contenido administrable en JSON.
 * Vive bajo /admin para que el proxy del panel la proteja; la sesión se
 * revalida aquí igualmente (defensa en profundidad).
 */
export async function GET() {
  try {
    await requireAdminSession();
  } catch {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }

  const [
    settings,
    projects,
    experience,
    education,
    certifications,
    skills,
    languages,
    courses,
    templates,
  ] = await Promise.all([
    adminGetSettings(),
    adminAllProjects(),
    adminAllExperience(),
    adminAllEducation(),
    adminAllCertifications(),
    adminAllSkills(),
    adminAllLanguages(),
    adminAllCourses(),
    adminAllTemplates(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    settings,
    projects,
    experience,
    education,
    certifications,
    skills,
    languages,
    courses,
    templates,
  };
  const day = new Date().toISOString().slice(0, 10);

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="pablogarrido-contenido-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
