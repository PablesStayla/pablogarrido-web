/**
 * Auditoría determinística de SEO y calidad editorial (coste $0, ejecución inmediata).
 * Evalúa el contenido real de la base de datos sin depender de llamadas a LLM.
 */

export type SeoSeverity = "critical" | "warning" | "ok";

export type SeoFinding = {
  id: string;
  section: string;
  severity: SeoSeverity;
  title: string;
  detail: string;
  href: string;
};

export type SeoAuditInput = {
  settings: {
    name: string;
    title: string;
    tagline: string;
    email: string;
    linkedin: string;
    github: string;
    aboutP1: string;
    aboutP2: string;
    aboutP3: string;
  } | null;
  projects: Array<{
    id: number;
    slug: string;
    title: string;
    summary: string;
    outcome: string;
    problem: string;
    features: string[];
    tags: string[];
    developmentStatus: string;
    status: string;
    featured: boolean;
  }>;
  courses: Array<{
    id: number;
    slug: string;
    title: string;
    summary: string;
    landingMd: string;
    priceClp: number;
    status: string;
    lessonCount: number;
  }>;
  templates: Array<{
    id: number;
    slug: string;
    title: string;
    descriptionMd: string;
    priceClp: number;
    fileName: string;
    status: string;
  }>;
  cvCounts: {
    experience: number;
    education: number;
    certifications: number;
    skills: number;
    languages: number;
  };
};

export type SeoAuditReport = {
  score: number;
  summary: { critical: number; warning: number; ok: number };
  findings: SeoFinding[];
};

const PENALTY: Record<SeoSeverity, number> = {
  critical: 12,
  warning: 4,
  ok: 0,
};

function checkTagline(tagline: string): SeoFinding {
  const len = tagline.trim().length;
  if (len >= 50 && len <= 170) {
    return {
      id: "settings-tagline-ok",
      section: "Identidad",
      severity: "ok",
      title: "Titular principal bien calibrado",
      detail: `${len} caracteres, apto para portada y meta description.`,
      href: "/admin/ajustes",
    };
  }
  return {
    id: "settings-tagline",
    section: "Identidad",
    severity: "warning",
    title: "Titular (tagline) fuera del rango óptimo para SEO",
    detail: `Tiene ${len} caracteres (recomendado entre 50 y 170 para meta description).`,
    href: "/admin/ajustes",
  };
}

function checkSettings(settings: SeoAuditInput["settings"]): SeoFinding[] {
  if (!settings) {
    return [
      {
        id: "settings-missing",
        section: "Identidad",
        severity: "critical",
        title: "Falta configuración principal del sitio",
        detail: "No existe la fila de ajustes; el sitio usa valores de respaldo.",
        href: "/admin/ajustes",
      },
    ];
  }
  const findings: SeoFinding[] = [checkTagline(settings.tagline)];
  if (!settings.linkedin.trim()) {
    findings.push({
      id: "settings-linkedin",
      section: "Identidad",
      severity: "warning",
      title: "Enlace de LinkedIn sin configurar",
      detail: "Añadir LinkedIn refuerza la autoridad de perfil y los datos estructurados JSON-LD.",
      href: "/admin/ajustes",
    });
  }
  const emptyParagraphs = [settings.aboutP1, settings.aboutP2, settings.aboutP3].filter(
    (p) => p.trim().length < 40,
  );
  if (emptyParagraphs.length > 0) {
    findings.push({
      id: "settings-about",
      section: "Identidad",
      severity: "warning",
      title: "Sección «Sobre mí» incompleta",
      detail: `${emptyParagraphs.length} párrafo(s) de biografía tienen menos de 40 caracteres.`,
      href: "/admin/ajustes",
    });
  }
  return findings;
}

function isIncompleteMvp(project: SeoAuditInput["projects"][number]): boolean {
  if (project.developmentStatus !== "mvp") return false;
  return !project.problem.trim() || project.features.length === 0;
}

function checkProjectRow(project: SeoAuditInput["projects"][number]): SeoFinding[] {
  const issues: SeoFinding[] = [];
  if (!project.slug.trim()) {
    issues.push({
      id: `project-slug-${project.id}`,
      section: "Proyectos",
      severity: "critical",
      title: `Proyecto sin slug: ${project.title}`,
      detail: "Define un slug explícito para mantener URLs canónicas estables.",
      href: "/admin/proyectos",
    });
  }
  if (!project.outcome.trim()) {
    issues.push({
      id: `project-outcome-${project.id}`,
      section: "Proyectos",
      severity: "warning",
      title: `Sin resultado verificable: ${project.title}`,
      detail: "El campo «Resultado» mejora la conversión en tarjetas de portada y /proyectos.",
      href: "/admin/proyectos",
    });
  }
  if (project.tags.length < 2) {
    issues.push({
      id: `project-tags-${project.id}`,
      section: "Proyectos",
      severity: "warning",
      title: `Pocas etiquetas en «${project.title}»`,
      detail: "Incluye al menos 2 tecnologías o dominios para mejorar el filtrado y búsqueda.",
      href: "/admin/proyectos",
    });
  }
  if (isIncompleteMvp(project)) {
    issues.push({
      id: `project-mvp-${project.id}`,
      section: "Proyectos",
      severity: "warning",
      title: `Ficha MVP incompleta: ${project.title}`,
      detail: "Añade «Problema que resuelve» y al menos una funcionalidad clave.",
      href: "/admin/proyectos",
    });
  }
  return issues;
}

function checkDuplicateProjectSlugs(projects: SeoAuditInput["projects"]): SeoFinding[] {
  const counts = new Map<string, number>();
  for (const p of projects) {
    const slug = p.slug.trim().toLowerCase();
    if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([slug]) => slug);
  if (duplicates.length === 0) return [];
  return [
    {
      id: "project-duplicate-slugs",
      section: "Proyectos",
      severity: "critical",
      title: "Slugs duplicados en proyectos publicados",
      detail: `Colisión detectada en: ${duplicates.join(", ")}.`,
      href: "/admin/proyectos",
    },
  ];
}

function checkProjects(projects: SeoAuditInput["projects"]): SeoFinding[] {
  const published = projects.filter((p) => p.status === "published");
  if (published.length === 0) {
    return [
      {
        id: "projects-empty",
        section: "Proyectos",
        severity: "critical",
        title: "No hay proyectos publicados",
        detail: "Publica al menos un proyecto para poblar la portada y /proyectos.",
        href: "/admin/proyectos",
      },
    ];
  }
  const findings = [
    ...checkDuplicateProjectSlugs(published),
    ...published.flatMap(checkProjectRow),
  ];
  const featuredCount = published.filter((p) => p.featured).length;
  if (featuredCount === 0) {
    findings.push({
      id: "projects-featured",
      section: "Proyectos",
      severity: "warning",
      title: "Ningún proyecto marcado como destacado",
      detail: "Destaca tus 3–4 proyectos clave para darles visibilidad en la portada.",
      href: "/admin/proyectos",
    });
  }
  if (findings.length === 0) {
    findings.push({
      id: "projects-ok",
      section: "Proyectos",
      severity: "ok",
      title: `${published.length} proyectos publicados con fichas completas`,
      detail: "Slugs únicos, resultados verificables y etiquetas al día.",
      href: "/admin/proyectos",
    });
  }
  return findings;
}

function checkCourseRow(course: SeoAuditInput["courses"][number]): SeoFinding[] {
  const issues: SeoFinding[] = [];
  if (course.lessonCount === 0) {
    issues.push({
      id: `course-lessons-${course.id}`,
      section: "Cursos",
      severity: "critical",
      title: `Curso publicado sin lecciones: ${course.title}`,
      detail: "Añade al menos una lección antes de vender este curso.",
      href: `/admin/cursos/${course.id}`,
    });
  }
  if (course.landingMd.trim().length < 120) {
    issues.push({
      id: `course-landing-${course.id}`,
      section: "Cursos",
      severity: "warning",
      title: `Ficha de venta breve en «${course.title}»`,
      detail: "Amplía el Markdown de venta (objetivos, temario y público) sobre 120 caracteres.",
      href: `/admin/cursos/${course.id}`,
    });
  }
  return issues;
}

function checkCourses(courses: SeoAuditInput["courses"]): SeoFinding[] {
  const published = courses.filter((c) => c.status === "published");
  const findings = published.flatMap(checkCourseRow);
  if (published.length > 0 && findings.length === 0) {
    findings.push({
      id: "courses-ok",
      section: "Cursos",
      severity: "ok",
      title: `${published.length} curso(s) publicado(s) con lecciones y ficha completa`,
      detail: "Catálogo formativo consistente y listo para compra.",
      href: "/admin/cursos",
    });
  }
  return findings;
}

function checkTemplateRow(tpl: SeoAuditInput["templates"][number]): SeoFinding[] {
  const issues: SeoFinding[] = [];
  if (!tpl.fileName.trim()) {
    issues.push({
      id: `template-file-${tpl.id}`,
      section: "Plantillas",
      severity: "critical",
      title: `Plantilla sin archivo asociado: ${tpl.title}`,
      detail: "Configura el nombre del archivo descargable antes de venderla.",
      href: "/admin/plantillas",
    });
  }
  if (tpl.descriptionMd.trim().length < 80) {
    issues.push({
      id: `template-desc-${tpl.id}`,
      section: "Plantillas",
      severity: "warning",
      title: `Descripción corta en plantilla «${tpl.title}»`,
      detail: "Detalla qué incluye la planilla y requisitos de uso (≥ 80 caracteres).",
      href: "/admin/plantillas",
    });
  }
  return issues;
}

function checkTemplates(templates: SeoAuditInput["templates"]): SeoFinding[] {
  const published = templates.filter((tpl) => tpl.status === "published");
  const findings = published.flatMap(checkTemplateRow);
  if (published.length > 0 && findings.length === 0) {
    findings.push({
      id: "templates-ok",
      section: "Plantillas",
      severity: "ok",
      title: `${published.length} plantilla(s) publicada(s) completas`,
      detail: "Todas tienen archivo descargable y descripción adecuada.",
      href: "/admin/plantillas",
    });
  }
  return findings;
}

function checkCvCounts(counts: SeoAuditInput["cvCounts"]): SeoFinding[] {
  const required: Array<[string, number, string]> = [
    ["Experiencia laboral", counts.experience, "/admin/experiencia"],
    ["Formación académica", counts.education, "/admin/educacion"],
    ["Habilidades técnicas", counts.skills, "/admin/habilidades"],
    ["Idiomas", counts.languages, "/admin/habilidades"],
  ];
  const missing = required.filter(([, n]) => n === 0);
  if (missing.length === 0) {
    return [
      {
        id: "cv-ok",
        section: "CV",
        severity: "ok",
        title: "Secciones principales del CV pobladas",
        detail: `${counts.experience} experiencias · ${counts.education} formación · ${counts.certifications} certificaciones · ${counts.skills} habilidades.`,
        href: "/admin/experiencia",
      },
    ];
  }
  return missing.map(([label, , href]) => ({
    id: `cv-missing-${label.toLowerCase().replace(/\s+/g, "-")}`,
    section: "CV",
    severity: "warning",
    title: `Sección del CV vacía: ${label}`,
    detail: "Completa esta sección para mantener el CV público y el JSON-LD actualizados.",
    href,
  }));
}

/** Ejecuta la auditoría determinística completa y devuelve puntaje 0–100. */
export function runSeoAudit(input: SeoAuditInput): SeoAuditReport {
  const findings = [
    ...checkSettings(input.settings),
    ...checkProjects(input.projects),
    ...checkCourses(input.courses),
    ...checkTemplates(input.templates),
    ...checkCvCounts(input.cvCounts),
  ];
  const summary = { critical: 0, warning: 0, ok: 0 };
  let penalty = 0;
  for (const item of findings) {
    summary[item.severity] += 1;
    penalty += PENALTY[item.severity];
  }
  const score = Math.max(0, Math.min(100, 100 - penalty));
  return { score, summary, findings };
}
