/**
 * Recuperación local sin LLM: responde desde el contenido real del sitio.
 * Determinista y testeable; el LLM solo se usa si hay clave configurada.
 */
import {
  about,
  certifications,
  experience,
  projects,
  seedCourses,
  site,
  skills,
  specialities,
} from "@/lib/content";

type Entry = { keys: string[]; es: string; en: string };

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
  "a",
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

const publishedCourses = seedCourses.filter((course) => course.status === "published");

const entries: Entry[] = [
  {
    keys: ["hola", "buenas", "saludo", "ayuda", "hello", "hi", "hey", "help"],
    es: `¡Hola! Soy el asistente del portafolio de ${site.name} (${site.title}). Puedo responder sobre su experiencia en CODELCO y UdeC (FONDECYT), proyectos CFD, certificaciones, cursos, su CV o conceptos metalúrgicos como flotación, balances de masa y diagramas Eh–pH.`,
    en: `Hi! I'm ${site.name}'s portfolio assistant (${site.title}). Ask me about his experience at CODELCO and UdeC (FONDECYT), CFD projects, certifications, courses, his CV, or metallurgical concepts like flotation, mass balances, and Eh–pH diagrams.`,
  },
  {
    keys: [
      "quien es pablo",
      "who is pablo",
      "quien",
      "historia",
      "biografia",
      "impulsa",
      "profesionalmente",
      "perfil",
      "resumen",
      "background",
      "drives",
      "professionally",
      "story",
    ],
    es: `${site.name} es ${site.title} (Universidad de Concepción, Distinción Máxima) y estudiante de Magíster en Ingeniería Metalúrgica. ${about.paragraphs[2]} Ubicación: ${site.location}.`,
    en: `${site.name} is a Metallurgical Engineer (${site.title}, Universidad de Concepción, highest distinction) and MSc candidate in Metallurgical Engineering. He connects experimental metallurgy, CFD simulation, data analytics, and software to support traceable technical decisions.`,
  },
  {
    keys: [
      "experiencia",
      "trabajo",
      "trayectoria",
      "laboral",
      "empleo",
      "rol",
      "roles",
      "cargo",
      "work",
      "experience",
      "career",
      "role",
      "held",
    ],
    es: `Experiencia: ${experience.map((item) => `${item.period}: ${item.role} (${item.company})`).join(" · ")}. Detalle completo en /cv.`,
    en: `Experience: ${experience.map((item) => `${item.period}: ${item.role} (${item.company})`).join(" · ")}. Full detail at /cv (Spanish).`,
  },
  {
    keys: [
      "code",
      "codelco",
      "memorista",
      "mojabilidad",
      "infiltracion",
      "memoria",
      "openfoam",
      "valida",
      "validacion",
      "medicion",
      "mediciones",
      "gota",
      "validate",
    ],
    es: `CODELCO División Chuquicamata (2022–2023): memoria sobre mojabilidad e infiltración en minerales oxidados del Distrito Norte — caracterización y validación experimental con FRX, DRX, BET, gota sésil y goniometría, integrada con 8 simulaciones CFD 2D en OpenFOAM 10 para capilaridad y aire atrapado.`,
    en: `CODELCO Chuquicamata (2022–2023): undergraduate thesis on wetting/infiltration in oxidized minerals — experimental validation with XRF, XRD, BET, sessile drop and goniometry, integrated with 8 2D OpenFOAM CFD simulations (capillarity, trapped air).`,
  },
  {
    keys: [
      "fondecyt",
      "fondercyt",
      "minihidrociclon",
      "ciclon",
      "ciclones",
      "hidrociclones",
      "fonder",
      "cfd",
      "simulacion",
      "simulaciones",
      "fluent",
      "ansys",
      "simulation",
    ],
    es: `FONDECYT N.º 11220582 (2024–2025, UdeC, colaboración SMI–ICE–Chile): 12 simulaciones CFD en ANSYS Fluent de dos minihidrociclones en serie variando vortex finder y apex, con mallado, condiciones de borde y análisis paramétrico, complementadas con 8 simulaciones en OpenFOAM 10 para CODELCO.`,
    en: `FONDECYT 11220582 (2024–2025, UdeC): 12 ANSYS Fluent CFD simulations of two series minihydrocyclones varying vortex finder and apex, with meshing, boundary conditions and parametric analysis, plus 8 OpenFOAM 10 simulations for CODELCO.`,
  },
  {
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
    es: `Formación: Magíster en Ingeniería Metalúrgica en curso (procesamiento de minerales; tesis sobre CFD de dos minihidrociclones con segunda etapa asimétrica). Ingeniería Civil Metalúrgica 2024, Distinción Máxima, Universidad de Concepción (renovación de beca Articulación). Licenciatura 2021.`,
    en: `Education: MSc in Metallurgical Engineering (in progress, mineral processing; thesis on CFD of two minihydrocyclones, asymmetric second stage). BEng Metallurgical Engineering 2024, highest distinction, Universidad de Concepción.`,
  },
  {
    keys: [
      "certificacion",
      "certificaciones",
      "certificado",
      "diploma",
      "credencial",
      "certification",
      "certificate",
      "hold",
    ],
    es: `Certificaciones destacadas (220+ horas): ${certifications.slice(0, 5).join(" · ")}. Lista completa en /cv.`,
    en: `Highlighted certifications (220+ hours): ${certifications.slice(0, 5).join(" · ")}. Full list at /cv.`,
  },
  {
    keys: ["proyecto", "portafolio", "portfolio", "project", "repositories", "liderado", "led"],
    es: `Proyectos destacados: ${projects.map((item) => `${item.title} (${item.year})`).join("; ")}. Detalle en /proyectos.`,
    en: `Featured projects: ${projects.map((item) => `${item.title} (${item.year})`).join("; ")}. Details at /proyectos.`,
  },
  {
    keys: ["habilidad", "herramienta", "software", "programa", "skill", "stack", "software usado"],
    es: `Software: ${skills.software.slice(0, 8).join(", ")} y más. Áreas: ${skills.areas.join("; ")}.`,
    en: `Software: ${skills.software.slice(0, 8).join(", ")} and more. Areas: ${skills.areas.join("; ")}.`,
  },
  {
    keys: ["especialidad", "enfoque", "foco", "expertise", "fortaleza", "specialt"],
    es: specialities.map((item) => `${item.title}: ${item.description}`).join(" · "),
    en: specialities.map((item) => `${item.title}: ${item.description}`).join(" · "),
  },
  {
    keys: ["cv", "curriculum", "descarga", "descargarlo", "download", "pdf"],
    es: `El CV está en /cv y también en PDF: /cv-pablo-garrido.pdf (clic en «Descargar CV» del hero).`,
    en: `The CV is at /cv (Spanish) and as a PDF at /cv-pablo-garrido.pdf.`,
  },
  {
    keys: ["contacto", "correo", "email", "escribir", "contact", "reach", "mail"],
    es: `Puedes escribir a ${site.email} o usar el formulario de la sección «Contacto». En GitHub: ${site.github}.`,
    en: `You can write to ${site.email} or use the contact form at the bottom of the page. GitHub: ${site.github}.`,
  },
  {
    keys: [
      "disponibilidad",
      "disponible",
      "oportunidad",
      "consultoria",
      "contrat",
      "reclut",
      "buscar trabajo",
      "available",
      "opportunity",
      "consulting",
      "hiring",
      "relocation",
    ],
    es: `Disponibilidad: ${site.availability}. Abierto a roles y consultoría en procesos, proyectos, CFD y analítica de datos aplicada.`,
    en: `Availability: ${site.availability} (in Chile). Open to roles and consulting in processes, projects, CFD and applied data analytics.`,
  },
  {
    keys: ["salario", "sueldo", "remuneracion", "pretension", "salary", "pay", "compensation"],
    es: `Sobre compensación no incluyo cifras en el sitio; lo mejor es conversarlo directamente con Pablo en ${site.email}.`,
    en: `No salary figures are published here; best discussed directly with Pablo at ${site.email}.`,
  },
  {
    keys: ["ingles", "english", "idioma", "language"],
    es: `Idiomas: Español nativo; Inglés B2 estimado con lectura técnica alta.`,
    en: `Languages: Spanish (native); English (estimated B2, strong technical reading).`,
  },
  {
    keys: [
      "curso",
      "cursos",
      "publicado",
      "leccion",
      "lecciones",
      "plantilla",
      "video",
      "hd",
      "course",
      "published",
      "lesson",
      "video",
    ],
    es: `En /cursos está publicado «${publishedCourses[0]?.title ?? "Fundamentos de flotación"}»: incluye capítulos interactivos con ecuaciones técnicas, ejercicios prácticos y plantillas de cálculo descargables.`,
    en: `At /cursos you can find "${publishedCourses[0]?.title ?? "Fundamentos de flotación"}": it features interactive technical lessons, equations, and downloadable calculation templates.`,
  },
  {
    keys: [
      "laboratorio",
      "experimento",
      "experimentos",
      "intenta",
      "dato",
      "datos",
      "publica",
      "lab",
      "experiment",
      "data",
      "publish",
    ],
    es: `En /laboratorio hay 4 módulos interactivos: cinética de flotación R = R∞(1 − e^(−k·t)), balance de masa a dos productos, diagrama Eh–pH del cobre y telemetría de planta en vivo, además de casos con datos públicos WDI del Banco Mundial en /proyectos.`,
    en: `At /laboratorio there are 4 interactive modules: flotation kinetics R = R∞(1 − e^(−k·t)), two-product mass balance, copper Eh–pH diagram, and live plant telemetry, plus World Bank WDI open-data case studies at /proyectos.`,
  },
  {
    keys: ["flotacion", "flota", "colector", "espumante", "burbuja", "flotation"],
    es: `Flotación por espumas: separa minerales por hidrofobicidad superficial diferencial. Los colectores vuelven hidrofóbica la superficie útil, los espumantes estabilizan la espuma y el pH/modificadores regulan la selectividad. La cinética clásica es R = R∞(1 − e^(−k·t)). En /laboratorio hay un modelo interactivo (cinética de flotación).`,
    en: `Froth flotation separates minerals by differential surface hydrophobicity. Collectors hydrophobize the valuable surface, frothers stabilize the froth, modifiers/pH tune selectivity. Classical kinetics: R = R∞(1 − e^(−k·t)). An interactive model is at /laboratorio (Spanish).`,
  },
  {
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
    es: `Balance de masa a dos productos: f = c·R + t·(1 − R), con R la recuperación en peso del concentrado y f/c/t las leyes de alimentación/concentrado/relave; solo válido con c > f > t. Ejemplo interactivo en /laboratorio#balance (85,4 % de recuperación con pull de 2,4 % para la ley por defecto).`,
    en: `Two-product mass balance: f = c·R + t·(1 − R), where R is concentrate mass recovery and f/c/t the feed/concentrate/tail grades; valid only when c > f > t. Interactive example at /laboratorio#balance.`,
  },
  {
    keys: ["eh-ph", "eh", "ph", "pourbaix", "diagrama", "cu2o", "equilibrio"],
    es: `Diagrama Eh–pH del cobre: a pH bajo y oxidante el cobre está como Cu²⁺; con oxidación más leve aparece Cu₂O; y con oxidante fuerte, CuO. Las líneas O₂/H₂O e H₂O/H₂ marcan la estabilidad del agua. Interactivo en /laboratorio#pourbaix.`,
    en: `Copper Eh–pH diagram: at low pH/oxidant conditions copper appears as Cu²⁺; milder oxidation gives Cu₂O; strong oxidant gives CuO. O₂/H₂O and H₂O/H₂ lines bound water stability. Interactive at /laboratorio#pourbaix.`,
  },
  {
    keys: [
      "hidrometalurgia",
      "lixiviacion",
      "aglomeracion",
      "hmedallon",
      "hydrometallurgy",
      "leaching",
    ],
    es: `Hidrometalurgia: extracción por lixiviación en medio acuoso (p. ej., minerales oxidados de cobre con soluciones acidas). La memoria de CODELCO de Pablo caracterizó humectación e infiltración (gota sésil, goniometría) y modeló la capilaridad con CFD 2D.`,
    en: `Hydrometallurgy: aqueous-phase extraction (e.g., acid leaching of oxidized copper ores). Pablo's CODELCO thesis characterized wetting/infiltration (sessile drop, goniometry) and modeled capillarity with 2D CFD.`,
  },
  {
    keys: ["ia", "inteligencia artificial", "ai", "machine learning", "mcp", "llm"],
    es: `IA en el perfil: fundamentos de IA/ML y calidad de datos, servidores MCP que conectan herramientas y datos con asistentes, y esta misma web (Next.js, TypeScript) como proyecto de software. Su foco no es "IA por moda" sino automatizar lo repetitivo para decidir mejor.`,
    en: `AI in this profile: AI/ML fundamentals and data quality, MCP servers connecting tools and data with assistants, and this very site (Next.js, TypeScript) as a software project. Focus: automating repetition to decide better — not AI for its own sake.`,
  },
];

function scoreEntry(entry: Entry, questionNorm: string, questionTokens: Set<string>): number {
  let score = 0;
  for (const rawKey of entry.keys) {
    const key = normalize(rawKey);
    if (key.includes(" ")) {
      if (questionNorm.includes(key)) score += 3;
      continue;
    }
    const keyStem = stem(key);
    if (questionTokens.has(keyStem)) {
      score += 2;
      continue;
    }
    for (const token of questionTokens) {
      if (token.length >= 4 && (keyStem.startsWith(token) || token.startsWith(keyStem))) score += 1;
    }
  }
  return score;
}

/** Devuelve la mejor respuesta por recuperación, o null si no hay cobertura suficiente. */
export function retrieveAnswer(question: string, english: boolean): string | null {
  const questionTokens = new Set(tokens(question));
  if (questionTokens.size === 0) return null;
  const questionNorm = normalize(question);
  let best: { entry: Entry; score: number } | null = null;
  for (const entry of entries) {
    const score = scoreEntry(entry, questionNorm, questionTokens);
    if (!best || score > best.score) best = { entry, score };
  }
  if (!best || best.score < 2) return null;
  return english ? best.entry.en : best.entry.es;
}

export const assistantFallback = (english: boolean): string =>
  english
    ? `I don't have that information with certainty. The best option is emailing Pablo at ${site.email}.`
    : `No tengo esa información con certeza. Lo mejor es escribir a Pablo en ${site.email}.`;
