/**
 * Conocimiento del asistente: contenido real del sitio, sin cifras inventadas.
 * Se compone desde la semilla editorial (`content.ts`) para no duplicarla;
 * la ruta de API lo usa como system prompt (LLM) o corpus de recuperación.
 */
import {
  about,
  certifications,
  education,
  experience,
  languages,
  projects,
  site,
  skills,
  specialities,
  stats,
} from "@/lib/content";

const quien = `PERFIL: ${about.paragraphs.join(" ")} Disponibilidad: ${site.availability}. Ubicación: ${site.location}. ${stats.map((s) => `${s.value} ${s.label}`).join("; ")}. Idiomas: ${languages.map((l) => `${l.name} (${l.level})`).join(", ")}.`;
const especialidades = `ESPECIALIDADES: ${specialities.map((s) => `${s.title}: ${s.description}`).join(" | ")}`;
const experiencia = `EXPERIENCIA: ${experience.map((item) => `${item.period} · ${item.role} (${item.company}): ${item.highlights.join("; ")}`).join(" || ")}`;
const educacion = `EDUCACIÓN: ${education.map((item) => `${item.period} · ${item.degree}, ${item.school}${item.note ? ` — ${item.note}` : ""}`).join(" || ")}`;
const proyectos = `PROYECTOS: ${projects.map((item) => `${item.title} (${item.category}, ${item.year}): ${item.summary} [${item.tags.join(", ")}]`).join(" || ")}`;
const skillsSection = `HERRAMIENTAS Y ÁREAS: Software — ${skills.software.join(", ")}. Áreas — ${skills.areas.join(", ")}.`;
const certificaciones = `CERTIFICACIONES: ${certifications.join("; ")}.`;
const tutor = `FUNDAMENTOS DE INGENIERÍA (para el tutor): Flotación — la flotación por espumas separa minerales útiles por adhesión selectiva a burbujas según hidrofobicidad superficial (los colectores aumentan hidrofobicidad, los espumantes estabilizan la espuma, modificadores/pH regulan la selectividad); la cinética suele modelarse R = R∞(1 − e^(−k t)). Balance de masa a dos productos: ley de alimentación f = c·R + t·(1 − R) con R la recuperación en peso del concentrado; validación c > f > t. Diagrama Eh-pH del cobre: el cobre pasa por Cu²⁺ (ácido oxidante), Cu₂O (leve oxidación) y CuO (oxidante fuerte); los límites de estabilidad del agua son O₂/H₂O e H₂O/H₂. Minihidrociclones: separación por fuerza centrífuga según tamaño y densidad; el vortex finder y el apex fijan el corte granulométrico. En esta web: /laboratorio (modelos interactivos), /cursos y /mi-historia.`;
const contacto = `CONTACTO Y DESCARGA: correo ${site.email}; CV en /cv y PDF en /cv-pablo-garrido.pdf; GitHub ${site.github}.`;

export function knowledgeBrief(english: boolean): string {
  const parts = [
    quien,
    experiencia,
    educacion,
    proyectos,
    skillsSection,
    certificaciones,
    especialidades,
    tutor,
    contacto,
  ];
  const header = english
    ? `You are Pablo Garrido's portfolio assistant (${site.title}, Universidad de Concepción). Answer ONLY with the sections below plus general metallurgical engineering fundamentals matching /laboratorio. Never invent figures, employers or dates; if missing, say so and suggest emailing ${site.email}. Replies of at most ~120 words, in English unless the visitor writes Spanish. Decline off-topic questions politely.`
    : `Eres el asistente del portafolio de ${site.name} (${site.title}, Universidad de Concepción). Responde SOLO con las secciones de abajo y fundamentos generales de ingeniería metalúrgica equivalentes a /laboratorio. No inventes cifras, empleadores ni fechas: si algo no está aquí, dilo y sugiere escribir a ${site.email}. Respuestas de máximo ~120 palabras, en español salvo que te hablen en inglés. Temas ajenos: rechaza con cortesía.`;
  return [header, ...parts].join("\n");
}
