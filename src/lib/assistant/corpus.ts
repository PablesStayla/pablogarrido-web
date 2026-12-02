/**
 * Corpus citable para el asistente IA (RAG).
 *
 * Se construye en código desde el contenido real del sitio (seeds editoriales
 * + datos ya públicos). No lleva datos inventados: si una respuesta necesita
 * cifras no presentes aquí ni en el contexto recuperado, el modelo debe decirlo.
 *
 * Se embebe con `scripts/ingest-assistant.ts` y se recupera por similitud
 * coseno en `src/lib/assistant/rag.ts`. Todo el contenido es contenido público.
 */
import {
  about,
  certifications,
  contact,
  education,
  experience,
  languages,
  projects,
  seedCourses,
  seedTemplates,
  site,
  skills,
  specialities,
  stats,
} from "@/lib/content";
import { COMPLEMENTARY_ACTIVITIES } from "@/lib/cv-complementary";

export type CorpusChunk = {
  kind: string;
  /** Ruta pública donde vive el contenido (para citar). */
  locator: string;
  title: string;
  body: string;
};

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const BODY_LIMIT = 1500;

/** Texto acotado y saneado: el embedding gana con parágrafos densos, no largos. */
export function compact(text: string): string {
  return oneLine(text).slice(0, BODY_LIMIT);
}

/** Helper compartido para añadir chunks válidos (cuerpo ≥ 12 caracteres). */
function makeAdd(chunks: CorpusChunk[]) {
  return (kind: string, locator: string, title: string, body: string) => {
    const clean = compact(body);
    if (clean.length >= 12) chunks.push({ kind, locator, title, body: clean });
  };
}

type Add = ReturnType<typeof makeAdd>;

function addEditorialIntro(add: Add) {
  add(
    "especialidades",
    "/#especialidades",
    "Especialidades técnicas",
    specialities.map((s) => `${s.title}: ${s.description}`).join(" "),
  );
  add(
    "cv",
    "/cv",
    "CV descargable",
    "El CV completo se consulta en /cv (PDF: cv-pablo-garrido.pdf) e incluye experiencia, proyectos, educación, habilidades, certificaciones, idiomas y actividades académicas y complementarias.",
  );
  for (const item of COMPLEMENTARY_ACTIVITIES) {
    add(
      "complementaria",
      "/cv#complementarias",
      item.role,
      `${item.period} · ${item.organization} (${item.scopeMetric}). Funciones: ${item.functions.join(" ")} Logros: ${item.achievements.join(" ")} Habilidades técnicas: ${item.technicalSkills.join(", ")}. Habilidades blandas: ${item.softSkills.join(", ")}.`,
    );
  }
}

function addFoundationChunks(add: Add) {
  add(
    "fundamentos",
    "/proyectos/simulacion-metalurgica-flotacion-pourbaix",
    "Flotación por espumas",
    "Flotación por espumas: separación por hidrofobicidad superficial diferencial. Los colectores vuelven hidrofóbica la superficie útil; los espumantes estabilizan la espuma; pH y modificadores regulan selectividad. Cinética clásica de primer orden: R = R∞(1 − e^(−k·t)). Un k alto indica partículas liberadas e hidrofóbicas; un k bajo sugiere problemas de liberación, granulometría o reactivos.",
  );
  add(
    "fundamentos",
    "/proyectos/simulacion-metalurgica-flotacion-pourbaix",
    "Balance de masa de dos productos",
    "Flotación / concentración, dos productos (concentrado y relave): f = c·R + t·(1 − R) con f alimentación, c concentrado, t relave, R recuperación en masa. Condición de validez: c > f > t. Recuperación de componente: R = c(c − t) / (f(c_c − t_t)) con c, c_c, t, t_t fracciones de mineral útil en cada corriente.",
  );
  add(
    "fundamentos",
    "/proyectos/simulacion-metalurgica-flotacion-pourbaix",
    "Diagrama Eh-pH del cobre",
    "El diagrama Eh-pH muestra las zonas de estabilidad: Cu²⁺ predomina en medios ácidos, Cu₂O (óxido cuproso) aparece en torno a pH 4–7 y CuO (óxido cúprico) a pH más alto. En lixiviación con ácido sulfúrico se estabilizan especies cargadas; la remolienda de minerales oxidados busca liberar y exponer esas fases para su disolución con oxidantes.",
  );
  add(
    "fundamentos",
    "/proyectos/minihidrociclones-en-serie",
    "Hidrociclones y separación",
    "El hidrociclón separa partículas por densidad y tamaño: la fracción gruesa/densa sale por apex (underflow) y la fina/liviana por vórtex finder (overflow). Variables clave: diámetro de ciclón, presión de operación, vortex finder y apex; mayor presión → corte más fino y mayor capacidad. Modelados en serie para escalamiento de segunda etapa asimétrica.",
  );
  add(
    "fondecyt",
    "/proyectos",
    "FONDECYT N.º 11220582",
    "FONDECYT N.º 11220582 (2024–2025, UdeC, colaboración SMI–ICE–Chile): 12 simulaciones ANSYS Fluent de dos minihidrociclones conectados en serie, variando vortex finder y apex, con mallado ASME V&V y GCI (hasta 864.000 celdas, error de balance < 0.1 %) y validación en bancada hidráulica de circuito cerrado (error ≤ 15 %) para remoción de caolinita ultrafina.",
  );
}

/**
 * Contenido editorial estático que NO vive en la BD: especialidades, CV,
 * actividades complementarias, fundamentos de ingeniería y FONDECYT. Lo
 * reutilizan buildCorpus y el corpus desde BD (--from-db).
 */
export function editorialChunks(): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  addEditorialIntro(add);
  addFoundationChunks(add);
  return chunks;
}

function addCatalogChunks(add: ReturnType<typeof makeAdd>) {
  for (const course of seedCourses.filter((c) => c.status === "published"))
    add("curso", `/cursos/${course.slug}`, `Curso: ${course.title}`, course.summary);
  for (const item of seedTemplates.filter((t) => t.status === "published"))
    add(
      "plantilla",
      "/cursos",
      `Plantilla: ${item.title}`,
      `${item.descriptionMd} Disponible en /cursos.`,
    );
}

function addProfileChunks(add: Add) {
  add(
    "sitio",
    "/",
    "Perfil general de Pablo Garrido",
    `${site.name} — ${site.title}. ${site.tagline} Ubicación: ${site.location}. ${site.availability}. Indicadores: ${stats
      .map((s) => `${s.value} ${s.label}`)
      .join("; ")}.`,
  );
  add(
    "sobre-mi",
    "/#sobre-mi",
    "Quién es Pablo",
    `${about.heading}. ${about.paragraphs.join(" ")}`,
  );
}

function addCvChunks(add: Add) {
  for (const item of experience)
    add(
      "experiencia",
      "/cv#experiencia",
      `${item.role} — ${item.period}`,
      `${item.period} · ${item.role} — ${item.company}. ${item.highlights.join(" · ")}`,
    );

  for (const item of education)
    add(
      "educacion",
      "/cv#formacion",
      `${item.degree} — ${item.school}`,
      `${item.period} · ${item.degree}, ${item.school}. ${item.note}`,
    );

  add(
    "certificaciones",
    "/cv#certificaciones",
    "Certificaciones",
    `Certificaciones: ${certifications.join("; ")}.`,
  );
  add(
    "habilidades",
    "/cv#competencias",
    "Software, áreas e idiomas",
    `Software y herramientas: ${skills.software.join(", ")}. Áreas: ${skills.areas.join(
      ", ",
    )}. Idiomas: ${languages.map((l) => `${l.name} ${l.level}`).join("; ")}.`,
  );
}

function addProjectAndContactChunks(add: Add) {
  for (const p of projects)
    add(
      "proyecto",
      "/proyectos",
      p.title,
      `${p.year} · ${p.category}. ${p.summary} Tags: ${p.tags.join(", ")}.`,
    );

  add(
    "contacto",
    "/#contacto",
    "Contacto y disponibilidad",
    `${contact.text} Correo: ${site.email}. Disponibilidad: ${site.availability}. Mejor canal: correo directo.`,
  );
}

export function buildCorpus(): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  addProfileChunks(add);
  addCvChunks(add);
  addProjectAndContactChunks(add);
  addCatalogChunks(add);
  chunks.push(...editorialChunks());
  return chunks;
}
