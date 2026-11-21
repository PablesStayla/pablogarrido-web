import { site } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Resumen del sitio para asistentes de IA (llms.txt).
 * Estático a propósito: sin BD ni datos por request.
 */
export function GET() {
  const body = [
    `# ${site.name} — ${site.title}`,
    "",
    `> ${site.tagline}`,
    "",
    "## Páginas principales",
    "",
    `- [Portada (es)](${SITE_URL}/): identidad profesional, propuesta de valor y resumen de especialidades.`,
    `- [Home (en)](${SITE_URL}/en): versión en inglés de la portada.`,
    `- [Proyectos / MVPs](${SITE_URL}/proyectos): productos tecnológicos, simuladores interactivos y fichas técnicas.`,
    `- [CV Profesional](${SITE_URL}/cv): expediente profesional digital, trayectoria, competencias técnicas e investigación.`,
    `- [Cursos](${SITE_URL}/cursos): formación técnica y catálogo de cursos de ingeniería metalúrgica.`,
    `- [Contacto](${SITE_URL}/#contacto): formulario directo, correo y canales profesionales.`,
    "",
    "## Contacto",
    "",
    `- Correo: ${site.email}`,
    `- GitHub: ${site.github}`,
    `- LinkedIn: ${site.linkedin}`,
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
