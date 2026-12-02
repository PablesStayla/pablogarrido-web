/**
 * Recuperación local sin LLM: responde desde el contenido real del sitio
 * y opcionalmente desde el catálogo vivo (cursos, plantillas y proyectos).
 * Determinista y testeable; el LLM solo se usa si hay clave configurada.
 */
import { site } from "@/lib/content";
import { type Entry, entries, SIMULATOR_PATH } from "./answer-entries";

export { followUpsFor } from "./answer-followups";
export { SIMULATOR_PATH };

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

export const assistantFallback = (english: boolean): string =>
  english
    ? `I don't have that information with certainty. The best option is emailing Pablo at ${site.email} or using the [Contact](/#contacto) page.`
    : `No tengo esa información con certeza. Lo mejor es escribir a Pablo en ${site.email} o usar la página de [Contacto](/#contacto).`;
