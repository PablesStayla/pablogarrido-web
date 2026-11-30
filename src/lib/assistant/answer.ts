/**
 * Recuperación local sin LLM: responde desde el contenido real del sitio
 * y opcionalmente desde el catálogo vivo (cursos, plantillas y proyectos).
 * Determinista y testeable; el LLM solo se usa si hay clave configurada.
 */
import { experience, projects, site, skills, specialities } from "@/lib/content";

export const SIMULATOR_PATH = "/proyectos/simulacion-metalurgica-flotacion-pourbaix";

export type RetrievalMatch = {
  reply: string;
  sources: string[];
  topic: string;
};

export type LiveCatalog = {
  courses: ReadonlyArray<{ slug: string; title: string; summary: string; priceClp: number }>;
  templates: ReadonlyArray<{ slug: string; title: string; priceClp: number }>;
  projects: ReadonlyArray<{ slug: string; title: string; summary: string; year: string }>;
};

type Entry = {
  topic: string;
  keys: string[];
  sources: string[];
  es: string;
  en: string;
};

const STOPWORDS = new Set([
  "a",
  "al",
  "algo",
  "como",
  "con",
  "cual",
  "cuáles",
  "cuando",
  "de",
  "del",
  "donde",
  "el",
  "ella",
  "es",
  "esta",
  "está",
  "este",
  "hay",
  "la",
  "las",
  "lo",
  "los",
  "me",
  "mi",
  "mis",
  "muy",
  "no",
  "o",
  "para",
  "por",
  "que",
  "qué",
  "se",
  "si",
  "sin",
  "sobre",
  "su",
  "sus",
  "un",
  "una",
  "unos",
  "y",
  "the",
  "an",
  "and",
  "are",
  "do",
  "does",
  "for",
  "from",
  "has",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "to",
  "what",
  "when",
  "where",
  "which",
  "who",
  "you",
  "about",
  "can",
  "i",
]);

export function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Flexión ligera: plurales simples es/en ("proyectos" → "proyecto"). */
function stem(word: string): string {
  if (word.endsWith("es") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("s") && word.length > 3) return word.slice(0, -1);
  return word;
}

function tokens(text: string): string[] {
  return (normalize(text).match(/[a-z0-9]{2,}/g) ?? [])
    .filter((token) => !STOPWORDS.has(token))
    .map(stem);
}

const entries: Entry[] = [
  {
    topic: "experience",
    keys: [
      "experiencia",
      "trabajo",
      "trayectoria",
      "laboral",
      "empleo",
      "work",
      "experience",
      "career",
    ],
    sources: ["/cv", "/#sobre-mi"],
    es: `Experiencia: ${experience.map((item) => `${item.period}: ${item.role} (${item.company})`).join(" · ")}. Detalle completo en [CV](/cv).`,
    en: `Experience: ${experience.map((item) => `${item.period}: ${item.role} (${item.company})`).join(" · ")}. Full detail at [CV](/cv) (Spanish).`,
  },
  {
    topic: "codelco",
    keys: ["code", "codelco", "memorista", "mojabilidad", "infiltracion", "memoria"],
    sources: ["/proyectos", "/cv"],
    es: `CODELCO División Chuquicamata (2022–2023): memoria sobre mojabilidad e infiltración en minerales oxidados del Distrito Norte — FRX, DRX, BET, gota sésil y 8 simulaciones CFD 2D en OpenFOAM 10 para capilaridad y aire atrapado. Más en [Proyectos](/proyectos).`,
    en: `CODELCO Chuquicamata (2022–2023): undergraduate thesis on wetting/infiltration in oxidized minerals — XRF, XRD, BET, sessile drop and 8 2D OpenFOAM CFD simulations (capillarity, trapped air). More at [Projects](/proyectos).`,
  },
  {
    topic: "fondecyt",
    keys: ["fondecyt", "minihidrociclon", "ciclon", "ciclones", "hidrociclones", "fluent"],
    sources: ["/proyectos", "/cv"],
    es: `FONDECYT N.º 11220582 (2024–2025, UdeC, colaboración SMI–ICE–Chile): 12 simulaciones ANSYS Fluent de dos minihidrociclones en serie variando vortex finder y apex, con mallado, condiciones de borde y análisis paramétrico. Detalle en [Proyectos](/proyectos).`,
    en: `FONDECYT 11220582 (2024–2025, UdeC): 12 ANSYS Fluent simulations of two series minihydrocyclones varying vortex finder and apex, with meshing, boundary conditions and parametric analysis. Details at [Projects](/proyectos).`,
  },
  {
    topic: "education",
    keys: [
      "educacion",
      "estudio",
      "estudia",
      "estudiar",
      "estudios",
      "udec",
      "universidad",
      "magister",
      "maestria",
      "titulo",
      "grado",
      "education",
      "degree",
      "university",
      "college",
      "study",
      "studied",
      "studies",
    ],
    sources: ["/cv", "/#sobre-mi"],
    es: `Formación: Ingeniería Civil Metalúrgica (2024, Distinción Máxima, Universidad de Concepción), Licenciatura en Ciencias de la Ingeniería (2021, UdeC) y Técnico de Nivel Medio en Mecánica Industrial (2014). Más en [CV](/cv).`,
    en: `Education: BEng in Metallurgical Engineering (2024, highest distinction, Universidad de Concepción), BSc in Engineering Sciences (2021, UdeC), and Industrial Mechanics Technical Diploma (2014). See [CV](/cv).`,
  },
  {
    topic: "projects",
    keys: ["proyecto", "portafolio", "portfolio", "project", "repositories"],
    sources: ["/proyectos", SIMULATOR_PATH],
    es: `Proyectos destacados: ${projects.map((item) => `${item.title} (${item.year})`).join("; ")}. Detalle en [Proyectos](/proyectos).`,
    en: `Featured projects: ${projects.map((item) => `${item.title} (${item.year})`).join("; ")}. Details at [Projects](/proyectos).`,
  },
  {
    topic: "skills",
    keys: ["habilidad", "herramienta", "software", "programa", "skill", "stack", "software usado"],
    sources: ["/cv", "/proyectos"],
    es: `Software: ${skills.software.slice(0, 8).join(", ")} y más. Áreas: ${skills.areas.join("; ")}.`,
    en: `Software: ${skills.software.slice(0, 8).join(", ")} and more. Areas: ${skills.areas.join("; ")}.`,
  },
  {
    topic: "specialities",
    keys: ["especialidad", "enfoque", "foco", "expertise", "fortaleza", "specialt"],
    sources: ["/proyectos", "/cv"],
    es: specialities.map((item) => `${item.title}: ${item.description}`).join(" · "),
    en: specialities.map((item) => `${item.title}: ${item.description}`).join(" · "),
  },
  {
    topic: "cv",
    keys: ["cv", "curriculum", "descarga", "download", "pdf"],
    sources: ["/cv", "/cv-pablo-garrido.pdf"],
    es: `El CV está en [CV](/cv) y también en PDF: [Descargar CV PDF](/cv-pablo-garrido.pdf) (clic en «Descargar CV» del hero).`,
    en: `The CV is at [CV](/cv) (Spanish) and as a PDF at [Download CV PDF](/cv-pablo-garrido.pdf).`,
  },
  {
    topic: "contact",
    keys: ["contacto", "correo", "email", "escribir", "contact", "reach", "mail"],
    sources: ["/#contacto"],
    es: `Puedes escribir a ${site.email} o usar el formulario en [Contacto](/#contacto). En GitHub: [GitHub](${site.github}).`,
    en: `You can write to ${site.email} or use the form at [Contact](/#contacto). GitHub: [GitHub](${site.github}).`,
  },
  {
    topic: "availability",
    keys: [
      "disponibilidad",
      "disponible",
      "oportunidad",
      "contrat",
      "reclut",
      "buscar trabajo",
      "available",
      "opportunity",
      "hiring",
      "relocation",
    ],
    sources: ["/#contacto", "/cv"],
    es: `Disponibilidad: ${site.availability}. Abierto a roles de procesos, proyectos, CFD y analítica de datos aplicada. Puedes coordinar vía [Contacto](/#contacto).`,
    en: `Availability: ${site.availability} (in Chile). Open to roles in processes, projects, CFD and applied data analytics. Reach out via [Contact](/#contacto).`,
  },
  {
    topic: "salary",
    keys: ["salario", "sueldo", "remuneracion", "pretension", "salary", "pay", "compensation"],
    sources: ["/#contacto"],
    es: `Sobre compensación no incluyo cifras en el sitio; lo mejor es conversarlo directamente con Pablo en ${site.email} o desde [Contacto](/#contacto).`,
    en: `No salary figures are published here; best discussed directly with Pablo at ${site.email} or via [Contact](/#contacto).`,
  },
  {
    topic: "languages",
    keys: ["ingles", "english", "idioma", "language"],
    sources: ["/cv"],
    es: `Idiomas: Español nativo; Inglés B2 estimado con lectura técnica alta.`,
    en: `Languages: Spanish (native); English (estimated B2, strong technical reading).`,
  },
  {
    topic: "courses",
    keys: ["curso", "cursos", "leccion", "lecciones", "clase", "clases", "course", "courses"],
    sources: ["/cursos"],
    es: `Los cursos técnicos publicados y sus contenidos paso a paso están disponibles en [Cursos](/cursos), con acceso inmediato al material tras la compra.`,
    en: `Published technical courses and step-by-step lessons are available at [Courses](/cursos), with immediate access after checkout.`,
  },
  {
    topic: "templates",
    keys: ["plantilla", "plantillas", "planilla", "excel", "template", "templates", "hoja"],
    sources: ["/cursos"],
    es: `Las plantillas descargables de cálculo metalúrgico están agrupadas en [Cursos y plantillas](/cursos), listas para descargar tras confirmar la compra.`,
    en: `Downloadable metallurgical calculation templates are listed at [Courses & templates](/cursos), ready for download after checkout.`,
  },
  {
    topic: "flotation",
    keys: ["flotacion", "flota", "colector", "espumante", "burbuja", "flotation"],
    sources: [SIMULATOR_PATH, "/cursos"],
    es: `Flotación por espumas: separa minerales por hidrofobicidad superficial diferencial. Los colectores vuelven hidrofóbica la superficie útil, los espumantes estabilizan la espuma y el pH/modificadores regulan la selectividad. La cinética clásica es R = R∞(1 − e^(−k·t)). En el [simulador interactivo](${SIMULATOR_PATH}) puedes explorar la cinética de flotación.`,
    en: `Froth flotation separates minerals by differential surface hydrophobicity. Collectors hydrophobize the valuable surface, frothers stabilize the froth, modifiers/pH tune selectivity. Classical kinetics: R = R∞(1 − e^(−k·t)). Explore the interactive model at the [interactive simulator](${SIMULATOR_PATH}) (Spanish).`,
  },
  {
    topic: "balance",
    keys: [
      "balance",
      "balances",
      "recuperacion",
      "recuperación",
      "ley",
      "grado",
      "grade",
      "mass balance",
    ],
    sources: [`${SIMULATOR_PATH}#balance`],
    es: `Balance de masa a dos productos: f = c·R + t·(1 − R), con R la recuperación en peso del concentrado y f/c/t las leyes de alimentación/concentrado/relave; solo válido con c > f > t. Prueba el ejemplo interactivo en [Balance de masa](${SIMULATOR_PATH}#balance) (85,4 % de recuperación con pull de 2,4 % para la ley por defecto).`,
    en: `Two-product mass balance: f = c·R + t·(1 − R), where R is concentrate mass recovery and f/c/t the feed/concentrate/tail grades; valid only when c > f > t. Try the interactive example at [Mass balance](${SIMULATOR_PATH}#balance).`,
  },
  {
    topic: "pourbaix",
    keys: ["eh-ph", "eh", "ph", "pourbaix", "diagrama", "cu2o", "equilibrio"],
    sources: [`${SIMULATOR_PATH}#pourbaix`],
    es: `Diagrama Eh–pH del cobre: a pH bajo y oxidante el cobre está como Cu²⁺; con oxidación más leve aparece Cu₂O; y con oxidante fuerte, CuO. Las líneas O₂/H₂O e H₂O/H₂ marcan la estabilidad del agua. Interactivo en [Diagrama Eh–pH](${SIMULATOR_PATH}#pourbaix).`,
    en: `Copper Eh–pH diagram: at low pH/oxidant conditions copper appears as Cu²⁺; milder oxidation gives Cu₂O; strong oxidant gives CuO. O₂/H₂O and H₂O/H₂ lines bound water stability. Interactive at [Eh–pH Diagram](${SIMULATOR_PATH}#pourbaix).`,
  },
  {
    topic: "hydrometallurgy",
    keys: [
      "hidrometalurgia",
      "lixiviacion",
      "aglomeracion",
      "humectacion",
      "hydrometallurgy",
      "leaching",
    ],
    sources: ["/proyectos", "/cv"],
    es: `Hidrometalurgia: extracción por lixiviación en medio acuoso (p. ej., minerales oxidados de cobre con soluciones ácidas). La memoria de CODELCO de Pablo caracterizó humectación e infiltración (gota sésil, goniometría) y modeló la capilaridad con CFD 2D.`,
    en: `Hydrometallurgy: aqueous-phase extraction (e.g., acid leaching of oxidized copper ores). Pablo's CODELCO thesis characterized wetting/infiltration (sessile drop, goniometry) and modeled capillarity with 2D CFD.`,
  },
  {
    topic: "ai",
    keys: ["ia", "inteligencia artificial", "ai", "machine learning", "mcp", "llm"],
    sources: ["/proyectos"],
    es: `IA en el perfil: fundamentos de IA/ML y calidad de datos, servidores MCP que conectan herramientas y datos con asistentes, y esta misma web (Next.js, TypeScript) como proyecto de software. Su foco no es "IA por moda" sino automatizar lo repetitivo para decidir mejor.`,
    en: `AI in this profile: AI/ML fundamentals and data quality, MCP servers connecting tools and data with assistants, and this very site (Next.js, TypeScript) as a software project. Focus: automating repetition to decide better — not AI for its own sake.`,
  },
];

function isPrefixMatch(keyStem: string, token: string): boolean {
  return token.length >= 4 && (keyStem.startsWith(token) || token.startsWith(keyStem));
}

function prefixMatchScore(keyStem: string, questionTokens: Set<string>): number {
  let partial = 0;
  for (const token of questionTokens) {
    if (isPrefixMatch(keyStem, token)) partial += 1;
  }
  return partial;
}

function scoreSingleKey(rawKey: string, questionNorm: string, questionTokens: Set<string>): number {
  const key = normalize(rawKey);
  if (key.includes(" ")) return questionNorm.includes(key) ? 3 : 0;
  const keyStem = stem(key);
  if (questionTokens.has(keyStem)) return 2;
  return prefixMatchScore(keyStem, questionTokens);
}

function scoreEntry(entry: Entry, questionNorm: string, questionTokens: Set<string>): number {
  let score = 0;
  for (const rawKey of entry.keys) {
    score += scoreSingleKey(rawKey, questionNorm, questionTokens);
  }
  return score;
}

function findBestEntry(
  questionNorm: string,
  questionTokens: Set<string>,
): { entry: Entry; score: number } | null {
  let best: { entry: Entry; score: number } | null = null;
  for (const entry of entries) {
    const score = scoreEntry(entry, questionNorm, questionTokens);
    if (!best || score > best.score) best = { entry, score };
  }
  return best;
}

/** Devuelve la mejor coincidencia local (respuesta, fuentes y tema) o null. */
export function retrieveAnswerMatch(question: string, english: boolean): RetrievalMatch | null {
  const questionTokens = new Set(tokens(question));
  if (questionTokens.size === 0) return null;
  const best = findBestEntry(normalize(question), questionTokens);
  if (!best || best.score < 2) return null;
  return {
    reply: english ? best.entry.en : best.entry.es,
    sources: best.entry.sources,
    topic: best.entry.topic,
  };
}

/** Devuelve la mejor respuesta por recuperación, o null si no hay cobertura suficiente. */
export function retrieveAnswer(question: string, english: boolean): string | null {
  return retrieveAnswerMatch(question, english)?.reply ?? null;
}

const formatClp = (price: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(price);

function hasAnyToken(questionTokens: Set<string>, candidates: readonly string[]): boolean {
  return candidates.some((word) => questionTokens.has(stem(normalize(word))));
}

function findMatchingCourse(
  questionTokens: Set<string>,
  courses: LiveCatalog["courses"],
): LiveCatalog["courses"][number] | undefined {
  return courses.find((course) => {
    const titleTokens = tokens(`${course.title} ${course.slug.replace(/-/g, " ")}`);
    return titleTokens.some((tok) => tok.length >= 4 && questionTokens.has(tok));
  });
}

function formatCoursesMatch(
  questionTokens: Set<string>,
  courses: LiveCatalog["courses"],
  english: boolean,
): RetrievalMatch | null {
  if (courses.length === 0) return null;
  const specific = findMatchingCourse(questionTokens, courses);
  if (specific) {
    const href = `/cursos/${specific.slug}`;
    const price = formatClp(specific.priceClp);
    return {
      topic: "courses",
      sources: [href, "/cursos"],
      reply: english
        ? `[${specific.title}](${href}) (${price}): ${specific.summary} You can view the syllabus and purchase it at [Courses](/cursos).`
        : `[${specific.title}](${href}) (${price}): ${specific.summary} Puedes ver el temario y adquirirlo en [Cursos](/cursos).`,
    };
  }
  const list = courses
    .slice(0, 4)
    .map((c) => `- [${c.title}](/cursos/${c.slug}) (${formatClp(c.priceClp)}): ${c.summary}`)
    .join("\n");
  return {
    topic: "courses",
    sources: ["/cursos", ...courses.slice(0, 2).map((c) => `/cursos/${c.slug}`)],
    reply: english
      ? `Published courses currently available:\n${list}\n\nExplore the full catalog at [Courses](/cursos).`
      : `Cursos publicados actualmente disponibles:\n${list}\n\nPuedes explorar el catálogo completo en [Cursos](/cursos).`,
  };
}

function formatTemplatesMatch(
  templates: LiveCatalog["templates"],
  english: boolean,
): RetrievalMatch | null {
  if (templates.length === 0) return null;
  const list = templates
    .slice(0, 4)
    .map((t) => `- **${t.title}** (${formatClp(t.priceClp)})`)
    .join("\n");
  return {
    topic: "templates",
    sources: ["/cursos"],
    reply: english
      ? `Downloadable templates currently available:\n${list}\n\nSee details and add to cart at [Courses & templates](/cursos).`
      : `Plantillas descargables disponibles actualmente:\n${list}\n\nRevisa los detalles y agrégalas al carrito en [Cursos y plantillas](/cursos).`,
  };
}

function formatProjectMatch(
  questionTokens: Set<string>,
  liveProjects: LiveCatalog["projects"],
  english: boolean,
): RetrievalMatch | null {
  const matched = liveProjects.find((project) => {
    const slugTokens = tokens(project.slug.replace(/-/g, " "));
    return slugTokens.filter((tok) => tok.length >= 4 && questionTokens.has(tok)).length >= 2;
  });
  if (!matched) return null;
  const href = `/proyectos/${matched.slug}`;
  return {
    topic: "projects",
    sources: [href, "/proyectos"],
    reply: english
      ? `[${matched.title}](${href}) (${matched.year}): ${matched.summary}`
      : `[${matched.title}](${href}) (${matched.year}): ${matched.summary}`,
  };
}

/** Recuperación sobre catálogo vivo (cursos, plantillas, proyectos) para complementar respuestas locales. */
export function retrieveCatalogAnswer(
  question: string,
  english: boolean,
  catalog: LiveCatalog,
): RetrievalMatch | null {
  const questionTokens = new Set(tokens(question));
  if (questionTokens.size === 0) return null;
  if (hasAnyToken(questionTokens, ["curso", "cursos", "leccion", "clase", "course", "courses"])) {
    return formatCoursesMatch(questionTokens, catalog.courses, english);
  }
  if (hasAnyToken(questionTokens, ["plantilla", "plantillas", "planilla", "excel", "template"])) {
    return formatTemplatesMatch(catalog.templates, english);
  }
  return formatProjectMatch(questionTokens, catalog.projects, english);
}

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

export const assistantFallback = (english: boolean): string =>
  english
    ? `I don't have that information with certainty. The best option is emailing Pablo at ${site.email} or using the [Contact](/#contacto) page.`
    : `No tengo esa información con certeza. Lo mejor es escribir a Pablo en ${site.email} o usar la página de [Contacto](/#contacto).`;
