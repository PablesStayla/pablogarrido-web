/** Preguntas de seguimiento contextuales del asistente (es/en), según tema o fuentes citadas. */

const FOLLOWUPS_ES: Record<string, string[]> = {
  experience: [
    "¿Qué proyectos CFD ha desarrollado?",
    "¿Dónde descargo su CV en PDF?",
    "¿Está disponible para oportunidades?",
  ],
  codelco: [
    "¿Qué hizo en el proyecto FONDECYT?",
    "¿Qué software de simulación domina?",
    "¿Dónde descargo su CV?",
  ],
  fondecyt: [
    "Cuéntame sobre su memoria en CODELCO",
    "¿Qué formación académica y certificaciones tiene?",
    "¿Qué proyectos destacados tiene?",
  ],
  education: [
    "¿Cuál es la experiencia de Pablo?",
    "¿Qué herramientas y software maneja?",
    "¿Dónde descargo su CV?",
  ],
  projects: [
    "Explícame la flotación por espumas",
    "Cuéntame sobre su memoria en CODELCO",
    "¿Qué cursos tiene publicados?",
  ],
  courses: [
    "¿Qué plantillas descargables ofrece?",
    "Explícame la flotación por espumas",
    "¿Cómo contacto con Pablo?",
  ],
  templates: [
    "¿Qué cursos tiene publicados?",
    "¿Qué es un balance de masa a dos productos?",
    "¿Cómo contacto con Pablo?",
  ],
  flotation: [
    "¿Qué es un balance de masa a dos productos?",
    "Explícame el diagrama Eh-pH del cobre",
    "¿Qué cursos tiene publicados?",
  ],
  balance: [
    "Explícame la flotación por espumas",
    "Explícame el diagrama Eh-pH del cobre",
    "¿Qué plantillas descargables ofrece?",
  ],
  pourbaix: [
    "Explícame la hidrometalurgia y lixiviación",
    "Explícame la flotación por espumas",
    "¿Qué proyectos destacados tiene?",
  ],
  cv: [
    "¿Está disponible para oportunidades?",
    "¿Cómo contacto con Pablo?",
    "¿Qué proyectos destacados tiene?",
  ],
  default: [
    "¿Qué proyectos destacados tiene?",
    "¿Qué cursos tiene publicados?",
    "¿Cómo descargo su CV?",
  ],
};

const FOLLOWUPS_EN: Record<string, string[]> = {
  experience: [
    "Which CFD projects has he worked on?",
    "Where can I download his PDF CV?",
    "Is he available for opportunities?",
  ],
  courses: [
    "Which downloadable templates are available?",
    "Explain froth flotation",
    "How do I contact Pablo?",
  ],
  projects: [
    "Tell me about his CODELCO thesis",
    "Which courses are published?",
    "How do I download his CV?",
  ],
  flotation: [
    "What is a two-product mass balance?",
    "Explain the copper Eh-pH diagram",
    "Which courses are published?",
  ],
  default: [
    "Which featured projects has he built?",
    "Which courses are published?",
    "How do I download his CV?",
  ],
};

function inferTopicFromSources(sources: readonly string[]): string {
  const first = sources[0] ?? "";
  if (first.startsWith("/cursos")) return "courses";
  if (first.startsWith("/proyectos")) return "projects";
  if (first.startsWith("/cv")) return "cv";
  return "default";
}

/** Genera 2–3 preguntas de seguimiento contextuales según el tema o las fuentes citadas. */
export function followUpsFor(
  topic: string | undefined,
  sources: readonly string[],
  english: boolean,
): string[] {
  const table = english ? FOLLOWUPS_EN : FOLLOWUPS_ES;
  const resolved = topic && table[topic] ? topic : inferTopicFromSources(sources);
  return (table[resolved] ?? table.default).slice(0, 3);
}
