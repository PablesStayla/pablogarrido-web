/**
 * Sugerencias de arranque según la página actual. El conjunto base mantiene
 * intacto «¿Cuál es la experiencia de Pablo?» (lo usa la prueba e2e).
 */

type SuggestionSet = { es: string[]; en: string[] };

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

const LAB_SUGGESTIONS: SuggestionSet = {
  es: [
    "¿Qué experimentos intenta en el laboratorio?",
    "Explícame el diagrama Eh-pH del cobre",
    "¿Qué datos publica en los simuladores?",
  ],
  en: [
    "What experiments does he try in the lab?",
    "Explain Eh-pH for copper to me",
    "What data does he publish in the simulators?",
  ],
};

const BY_PATH: Record<string, SuggestionSet> = {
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
  "/proyectos/simulacion-metalurgica-flotacion-pourbaix": LAB_SUGGESTIONS,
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
      "¿Qué plantillas descargables ofrece?",
      "Explícame la flotación por espumas",
    ],
    en: [
      "Which courses are published?",
      "Which downloadable templates are available?",
      "Explain froth flotation",
    ],
  },
  "/carrito": {
    es: [
      "¿Cómo accedo al material tras comprar?",
      "¿Qué cursos tiene publicados?",
      "¿Cómo contacto con Pablo?",
    ],
    en: [
      "How do I access materials after purchase?",
      "Which courses are published?",
      "How do I contact Pablo?",
    ],
  },
  "/laboratorios": LAB_SUGGESTIONS,
  "/lab": LAB_SUGGESTIONS,
  "/mi-historia": {
    es: ["¿Quién es Pablo?", "¿Cuál es su trayectoria?", "¿Qué lo impulsa profesionalmente?"],
    en: ["Who is Pablo?", "What is his background?", "What drives him professionally?"],
  },
  "/contacto": {
    es: ["¿Cómo contacto con Pablo?", "¿Está disponible para consultoría?", "¿Cuál es su correo?"],
    en: ["How do I contact Pablo?", "Is he available for consulting?", "What is his email?"],
  },
};

const PREFIX_SETS: Array<{ prefix: string; set: SuggestionSet }> = [
  {
    prefix: "/proyectos/",
    set: {
      es: [
        "¿Qué herramientas y metodología usa en sus proyectos?",
        "Háblame de la simulación CFD en minería",
        "¿Qué otros proyectos destacados tiene?",
      ],
      en: [
        "What tools and methodology does he use in his projects?",
        "Tell me about the CFD mining simulations",
        "What other featured projects has he built?",
      ],
    },
  },
  {
    prefix: "/cursos/",
    set: {
      es: [
        "¿Qué incluye este catálogo de cursos?",
        "¿Qué plantillas descargables ofrece?",
        "¿Cómo contacto con Pablo por dudas técnicas?",
      ],
      en: [
        "What is included in the course catalog?",
        "Which downloadable templates are available?",
        "How do I contact Pablo for technical questions?",
      ],
    },
  },
];

function lookupSuggestions(normalized: string): SuggestionSet | undefined {
  const exact = BY_PATH[normalized];
  if (exact) return exact;
  return PREFIX_SETS.find((entry) => normalized.startsWith(entry.prefix))?.set;
}

function normalizeSuggestionPath(pathname: string): string {
  return pathname.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase() || "/";
}

/** Normaliza la ruta (sin query/hash, minúsculas) y elige el conjunto. */
export function suggestionsFor(pathname: string | null | undefined, english: boolean): string[] {
  const base = english ? BASE_EN : BASE_ES;
  if (!pathname) return base;
  const special = lookupSuggestions(normalizeSuggestionPath(pathname));
  if (!special) return base;
  const contextual = english ? special.en : special.es;
  return [...contextual, ...base].slice(0, 4);
}
