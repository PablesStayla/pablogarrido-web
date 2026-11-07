/**
 * Sugerencias de arranque según la página actual. El conjunto base mantiene
 * intacto «¿Cuál es la experiencia de Pablo?» (lo usa la prueba e2e).
 */

const BASE_ES = [
  "¿Cuál es la experiencia de Pablo?",
  "¿Está disponible para oportunidades?",
  "¿Cómo descargo su CV?",
];
const BASE_EN = [
  "What is Pablo's experience?",
  "Is he available for opportunities?",
  "How do I download his CV?",
];

const BY_PATH: Record<string, { es: string[]; en: string[] }> = {
  "/proyectos": {
    es: [
      "¿Qué proyectos ha liderado?",
      "Háblame de la simulación CFD en minería",
      "¿Cómo valida sus mediciones?",
    ],
    en: [
      "Which projects has he led?",
      "Tell me about the CFD mining simulations",
      "How does he validate his results?",
    ],
  },
  "/cv": {
    es: [
      "¿Qué roles tiene Pablo?",
      "¿Qué certificaciones tiene?",
      "¿Dónde puedo descargarlo como PDF?",
    ],
    en: [
      "What roles has Pablo held?",
      "Which certifications does he hold?",
      "Where can I download the PDF?",
    ],
  },
  "/cursos": {
    es: [
      "¿Qué cursos tiene publicados?",
      "¿Cómo funciona el curso de flotación?",
      "¿Los videos son en HD?",
    ],
    en: [
      "Which courses are published?",
      "How does the flotation course work?",
      "Are the videos full HD?",
    ],
  },
  "/laboratorios": {
    es: [
      "¿Qué experimentos intenta en el laboratorio?",
      "Explícame el eh-pH del cobre",
      "¿Qué datos pública?",
    ],
    en: [
      "What experiments does he try in the lab?",
      "Explain Eh-pH for copper to me",
      "What data does he publish?",
    ],
  },
  "/lab": {
    es: [
      "¿Qué experimentos intenta en el laboratorio?",
      "Explícame el eh-pH del cobre",
      "¿Qué datos pública?",
    ],
    en: [
      "What experiments does he try in the lab?",
      "Explain Eh-pH for copper to me",
      "What data does he publish?",
    ],
  },
  "/mi-historia": {
    es: ["¿Quién es Pablo?", "¿Cuál es su trayectoria?", "¿Qué lo impulsa profesionalmente?"],
    en: ["Who is Pablo?", "What is his background?", "What drives him professionally?"],
  },
  "/contacto": {
    es: ["¿Cómo contacto con Pablo?", "¿Está disponible para consultoría?", "¿Cuál es su correo?"],
    en: ["How do I contact Pablo?", "Is he available for consulting?", "What is his email?"],
  },
};

/** Normaliza la ruta (sin query/hash, minúsculas) y elige el conjunto. */
export function suggestionsFor(pathname: string | null | undefined, english: boolean): string[] {
  const base = english ? BASE_EN : BASE_ES;
  if (!pathname) return base;
  const normalized = pathname.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase() || "/";
  const special = BY_PATH[normalized];
  if (!special) return base;
  const contextual = english ? special.en : special.es;
  return [...contextual, ...base].slice(0, 4);
}
