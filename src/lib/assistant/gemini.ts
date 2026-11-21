import { type Content, type GenerateContentResponse, GoogleGenAI } from "@google/genai";
import type { ChatTurn } from "./llm";
import type { GeminiChatModel } from "./roles";

export type GeminiChatResult =
  | { ok: true; reply: string }
  | { ok: false; status: number; message: string };

export type GeminiChatSession = {
  sendMessage: (params: { message: string }) => Promise<Pick<GenerateContentResponse, "text">>;
};

export type GeminiClientLike = {
  chats: {
    create: (params: {
      model: string;
      history?: Content[];
      config?: { systemInstruction?: string };
    }) => GeminiChatSession;
  };
};

const PLACEHOLDER_KEY_RE =
  /^(my_gemini_api_key|your_gemini_api_key|your_api_key|gemini_api_key|placeholder|todo|changeme|<[^>]+>)$/i;

export function geminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && !PLACEHOLDER_KEY_RE.test(key));
}

/**
 * Convierte el historial del cliente al formato `Content[]` de `@google/genai`.
 * Gemini exige que el historial comience con un turno de usuario y contenga
 * texto no vacío.
 */
export function toGeminiHistory(history: ChatTurn[]): Content[] {
  const mapped: Content[] = history
    .slice(-10)
    .filter((turn) => Boolean(turn.content.trim()))
    .map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content.slice(0, 600) }],
    }));

  const firstUserIndex = mapped.findIndex((item) => item.role === "user");
  if (firstUserIndex === -1) return [];
  return mapped.slice(firstUserIndex);
}

type ErrorRule = {
  statuses: readonly number[];
  pattern: RegExp;
  matchStatusOnly?: boolean;
  retryable: boolean;
  en: string;
  es: string;
  resolveStatus?: (code?: number) => number;
};

const GEMINI_ERROR_RULES: readonly ErrorRule[] = [
  {
    statuses: [403],
    pattern: /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i,
    matchStatusOnly: true,
    retryable: false,
    resolveStatus: (code) => (code === 403 ? 403 : 400),
    en: "Gemini API key is invalid or missing permissions. Check Settings > Secrets.",
    es: "La clave de Gemini API no es válida o no tiene permisos. Revisa Settings > Secrets.",
  },
  {
    statuses: [429],
    pattern: /RESOURCE_EXHAUSTED|quota|rate limit/i,
    matchStatusOnly: true,
    retryable: true,
    en: "Gemini quota reached temporarily. Please wait a moment and try again.",
    es: "Se alcanzó temporalmente la cuota de Gemini. Espera un momento e inténtalo de nuevo.",
  },
  {
    statuses: [404],
    pattern: /NOT_FOUND/i,
    matchStatusOnly: true,
    retryable: false,
    en: "The configured Gemini model was not found.",
    es: "El modelo de Gemini configurado no está disponible.",
  },
  {
    statuses: [400],
    pattern: /INVALID_ARGUMENT/i,
    matchStatusOnly: true,
    retryable: false,
    en: "Gemini could not process that request format.",
    es: "Gemini no pudo procesar el formato de esta solicitud.",
  },
];

function readStatusCode(error: unknown): number | undefined {
  const candidate = (error as { status?: unknown })?.status;
  return typeof candidate === "number" ? candidate : undefined;
}

/**
 * Traduce errores del SDK de Gemini en respuestas accionables para el cliente.
 */
export function extractGeminiError(
  error: unknown,
  english: boolean,
): { status: number; message: string; retryable: boolean } {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const statusCode = readStatusCode(error);

  for (const rule of GEMINI_ERROR_RULES) {
    const statusHit = Boolean(
      rule.matchStatusOnly && statusCode && rule.statuses.includes(statusCode),
    );
    if (statusHit || rule.pattern.test(raw)) {
      return {
        status: rule.resolveStatus ? rule.resolveStatus(statusCode) : rule.statuses[0],
        retryable: rule.retryable,
        message: english ? rule.en : rule.es,
      };
    }
  }

  return {
    status: 502,
    retryable: true,
    message: english
      ? "Gemini could not respond right now. Please try again in a few seconds."
      : "Gemini no pudo responder en este momento. Intenta nuevamente en unos segundos.",
  };
}

function createDefaultGeminiClient(): GeminiClientLike {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ejecuta un turno conversacional multi-turno usando `ai.chats.create` y
 * `chat.sendMessage` de `@google/genai`.
 */
export async function geminiChatReply({
  question,
  history,
  systemInstruction,
  model = "gemini-4-hydrogen",
  english = false,
  client,
  retryDelayMs = 400,
}: {
  question: string;
  history: ChatTurn[];
  systemInstruction: string;
  model?: GeminiChatModel;
  english?: boolean;
  client?: GeminiClientLike;
  retryDelayMs?: number;
}): Promise<GeminiChatResult> {
  const ai = client ?? createDefaultGeminiClient();
  const geminiHistory = toGeminiHistory(history);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const chat = ai.chats.create({
        model,
        history: geminiHistory,
        config: { systemInstruction },
      });
      const response = await chat.sendMessage({ message: question });
      const text = response.text?.trim();
      if (text) return { ok: true, reply: text };
      return {
        ok: false,
        status: 502,
        message: english
          ? "Gemini returned an empty response."
          : "Gemini devolvió una respuesta vacía.",
      };
    } catch (error) {
      const mapped = extractGeminiError(error, english);
      if (mapped.retryable && attempt === 0) {
        await waitMs(retryDelayMs);
        continue;
      }
      return { ok: false, status: mapped.status, message: mapped.message };
    }
  }

  return {
    ok: false,
    status: 502,
    message: english ? "Gemini request failed." : "No se pudo completar la consulta en Gemini.",
  };
}
