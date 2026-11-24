export type AssistantMsg = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  mode?: "llm" | "retrieval";
  sources?: string[];
  followUps?: string[];
  errorKind?: "rate_limit" | "network";
  retryText?: string;
};

export type AssistantRating = "up" | "down";

export const GREETING_ID = 0;
export const STORAGE_BASE = "pegm:assistant";
export const RATINGS_BASE = "pegm:assistant-ratings";
export const MAX_INPUT_CHARS = 600;
export const CHAR_COUNTER_THRESHOLD = 450;

export const COPY = {
  es: {
    fab: "Abrir asistente",
    close: "Cerrar asistente",
    expand: "Ampliar panel",
    collapse: "Reducir panel",
    title: "Asistente de Pablo",
    tagline: "IA del portafolio",
    online: "En línea · responde con contenido del sitio",
    placeholder: "Pregúntame sobre Pablo o la ingeniería…",
    send: "Enviar",
    stop: "Detener",
    retry: "Reintentar",
    sources: "Fuentes",
    followUps: "Seguir explorando",
    useful: "Respuesta útil",
    notUseful: "Respuesta no útil",
    copy: "Copiar respuesta",
    copied: "¡Copiada!",
    clear: "Limpiar conversación",
    jump: "Bajar a la última",
    thinking: "Pensando…",
    error: "No pude responder ahora. Escríbeme a",
    rateLimited:
      "Alcanzaste el límite temporal de consultas. Espera unos segundos e intenta nuevamente.",
    disclaimer:
      "Respuestas generadas por IA sobre el contenido del portafolio; pueden contener errores.",
    greeting:
      "Hola. Soy el asistente de este portafolio. Pregúntame por la experiencia de Pablo, sus proyectos, cursos, cómo descargar su CV… o por fundamentos de flotación, balances e Eh-pH.",
  },
  en: {
    fab: "Open assistant",
    close: "Close assistant",
    expand: "Expand panel",
    collapse: "Collapse panel",
    title: "Pablo's assistant",
    tagline: "Portfolio AI",
    online: "Online · answers from site content",
    placeholder: "Ask about Pablo or engineering…",
    send: "Send",
    stop: "Stop",
    retry: "Retry",
    sources: "Sources",
    followUps: "Keep exploring",
    useful: "Helpful answer",
    notUseful: "Unhelpful answer",
    copy: "Copy answer",
    copied: "Copied!",
    clear: "Clear conversation",
    jump: "Jump to latest",
    thinking: "Thinking…",
    error: "I couldn't answer right now. Email Pablo at",
    rateLimited: "Temporary query limit reached. Wait a few seconds and try again.",
    disclaimer: "AI-generated answers about the portfolio content; may contain errors.",
    greeting:
      "Hi. I'm this portfolio's assistant. Ask about Pablo's experience, his projects, courses, how to download his CV… or about flotation, mass balances and Eh-pH.",
  },
} as const;

export type AssistantCopy = (typeof COPY)["es"] | (typeof COPY)["en"];

/** Claves de sessionStorage por idioma para conservar el hilo al navegar entre rutas. */
export function sessionKeysFor(english: boolean): { storageKey: string; ratingsKey: string } {
  const locale = english ? "en" : "es";
  return {
    storageKey: `${STORAGE_BASE}:${locale}`,
    ratingsKey: `${RATINGS_BASE}:${locale}`,
  };
}

const SOURCE_LABELS_ES: Record<string, string> = {
  "/": "Inicio",
  "/cv": "CV",
  "/cv-pablo-garrido.pdf": "CV PDF",
  "/proyectos": "Proyectos",
  "/proyectos/simulacion-metalurgica-flotacion-pourbaix": "Simulador",
  "/cursos": "Cursos",
  "/contacto": "Contacto",
  "/mi-historia": "Historia",
  "/carrito": "Carrito",
};

const SOURCE_LABELS_EN: Record<string, string> = {
  "/": "Home",
  "/cv": "CV",
  "/cv-pablo-garrido.pdf": "CV PDF",
  "/proyectos": "Projects",
  "/proyectos/simulacion-metalurgica-flotacion-pourbaix": "Simulator",
  "/cursos": "Courses",
  "/contacto": "Contact",
  "/mi-historia": "Story",
  "/carrito": "Cart",
};

/** Etiqueta editorial compacta para una ruta interna citada por el asistente. */
export function formatSourceLabel(source: string, english: boolean): string {
  const [basePath, hash] = source.split("#");
  const table = english ? SOURCE_LABELS_EN : SOURCE_LABELS_ES;
  const known = table[basePath];
  if (known) return hash ? `${known} · #${hash}` : known;
  const lastSegment = basePath.split("/").filter(Boolean).at(-1);
  if (!lastSegment) return source;
  const readable = lastSegment.replace(/-/g, " ").slice(0, 28);
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

function readSseFields(block: string): { event: string; dataLine: string } {
  let event = "message";
  let dataLine = "";
  for (const rawLine of block.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) dataLine += line.slice(5).trim();
  }
  return { event, dataLine };
}

/** Parsea un bloque SSE (`event: ...\ndata: {...}`) emitido por `/api/assistant`. */
export function parseSseEventBlock(
  block: string,
): { event: string; data: Record<string, unknown> } | null {
  const { event, dataLine } = readSseFields(block);
  if (!dataLine) return null;
  try {
    const parsed: unknown = JSON.parse(dataLine);
    return isRecord(parsed) ? { event, data: parsed } : null;
  } catch {
    return null;
  }
}

function parseMode(mode: unknown): AssistantMsg["mode"] {
  return mode === "llm" || mode === "retrieval" ? mode : undefined;
}

function parseStringList(value: unknown, max: number, maxLen?: number): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const strings = value.filter((item): item is string => typeof item === "string").slice(0, max);
  return maxLen ? strings.map((item) => item.slice(0, maxLen)) : strings;
}

export function toAssistantMsg(
  data: { reply?: string; mode?: string; sources?: string[]; followUps?: string[] },
  fallback: string,
  id: number,
): AssistantMsg {
  const msg: AssistantMsg = { id, role: "assistant", content: data.reply ?? fallback };
  const mode = parseMode(data.mode);
  if (mode) msg.mode = mode;
  const sources = parseStringList(data.sources, 5, 120);
  if (sources) msg.sources = sources;
  const followUps = parseStringList(data.followUps, 3, 120);
  if (followUps) msg.followUps = followUps;
  return msg;
}

function isValidRole(role: unknown): role is "user" | "assistant" {
  return role === "user" || role === "assistant";
}

function isValidContent(content: unknown): content is string {
  return typeof content === "string" && content.trim().length > 0 && content.length <= 4000;
}

function isRating(value: unknown): value is AssistantRating {
  return value === "up" || value === "down";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

/** Valida un mensaje restaurado; devuelve null si cualquier parte está mal. */
export function sanitizeMsg(item: unknown): AssistantMsg | null {
  if (!isRecord(item)) return null;
  const msg = item as Partial<AssistantMsg>;
  if (!isValidRole(msg.role) || !isValidContent(msg.content)) return null;
  const clean: AssistantMsg = {
    id: parseId(msg.id),
    role: msg.role,
    content: msg.content,
    mode: parseMode(msg.mode),
    sources: parseStringList(msg.sources, 8),
  };
  const followUps = parseStringList(msg.followUps, 3, 120);
  if (followUps) clean.followUps = followUps;
  return clean;
}

/** Limpieza defensiva de cualquier historial leído desde sessionStorage. */
export function sanitizeStored(value: unknown): AssistantMsg[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(sanitizeMsg)
    .filter((msg): msg is AssistantMsg => msg !== null)
    .slice(-40);
}

/** Valida un mapa de calificaciones leído desde sessionStorage. */
export function sanitizeRatings(value: unknown): Record<number, AssistantRating> {
  if (!isRecord(value)) return {};
  const clean: Record<number, AssistantRating> = {};
  for (const [key, rating] of Object.entries(value)) {
    const id = Number(key);
    if (isRating(rating) && Number.isFinite(id)) clean[id] = rating;
  }
  return clean;
}

export function readSessionJson(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Copia texto al portapapeles con respaldo execCommand y dispara el callback al terminar. */
export function copyTextToClipboard(text: string, onDone: () => void): void {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(onDone).catch(onDone);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
  }
  onDone();
}
