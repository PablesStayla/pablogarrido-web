"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";
import { Markdown } from "@/components/chat/markdown-lite";
import { suggestionsFor } from "@/lib/assistant/suggestions";

type Msg = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  mode?: "llm" | "retrieval";
  sources?: string[];
};

const GREETING_ID = 0;
const STORAGE_BASE = "pegm:assistant";
const RATINGS_BASE = "pegm:assistant-ratings";

function toAssistantMsg(
  data: { reply?: string; mode?: string; sources?: string[] },
  fallback: string,
  id: number,
): Msg {
  const msg: Msg = { id, role: "assistant", content: data.reply ?? fallback };
  if (data.mode === "llm" || data.mode === "retrieval") msg.mode = data.mode;
  if (Array.isArray(data.sources)) {
    msg.sources = data.sources
      .filter((source) => typeof source === "string")
      .slice(0, 5)
      .map((source) => source.slice(0, 120));
  }
  return msg;
}

/** Valida un mensaje restaurado; devuelve null si cualquier parte está mal. */
function sanitizeMsg(item: unknown): Msg | null {
  if (typeof item !== "object" || item === null) return null;
  const msg = item as Partial<Msg>;
  if (msg.role !== "user" && msg.role !== "assistant") return null;
  if (typeof msg.content !== "string" || !msg.content.trim() || msg.content.length > 4000)
    return null;
  return {
    id: typeof msg.id === "number" ? msg.id : undefined,
    role: msg.role,
    content: msg.content,
    mode: msg.mode === "llm" || msg.mode === "retrieval" ? msg.mode : undefined,
    sources: Array.isArray(msg.sources)
      ? msg.sources.filter((s): s is string => typeof s === "string").slice(0, 8)
      : undefined,
  };
}

/** Limpieza defensiva de cualquier cosa que venga de sessionStorage. */
function sanitizeStored(value: unknown): Msg[] {
  if (!Array.isArray(value)) return [];
  const out: Msg[] = [];
  for (const item of value) {
    const msg = sanitizeMsg(item);
    if (msg) out.push(msg);
  }
  return out.slice(-40);
}

function readJson(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const COPY = {
  es: {
    fab: "Abrir asistente",
    close: "Cerrar asistente",
    title: "Asistente de Pablo",
    tagline: "IA del portafolio",
    online: "En línea · responde con contenido del sitio",
    placeholder: "Pregúntame sobre Pablo o la ingeniería…",
    send: "Enviar",
    useful: "Respuesta útil",
    notUseful: "Respuesta no útil",
    copy: "Copiar respuesta",
    copied: "¡Copiada!",
    clear: "Limpiar conversación",
    jump: "Bajar a la última",
    thinking: "Pensando…",
    error: "No pude responder ahora. Escríbeme a",
    disclaimer:
      "Respuestas generadas por IA sobre el contenido del portafolio; pueden contener errores.",
    greeting:
      "Hola. Soy el asistente de este portafolio. Pregúntame por la experiencia de Pablo, sus proyectos, cómo descargar su CV… o por fundamentos de flotación, balances e Eh-pH.",
  },
  en: {
    fab: "Open assistant",
    close: "Close assistant",
    title: "Pablo's assistant",
    tagline: "Portfolio AI",
    online: "Online · answers from site content",
    placeholder: "Ask about Pablo or engineering…",
    send: "Send",
    useful: "Helpful answer",
    notUseful: "Unhelpful answer",
    copy: "Copy answer",
    copied: "Copied!",
    clear: "Clear conversation",
    jump: "Jump to latest",
    thinking: "Thinking…",
    error: "I couldn't answer right now. Email Pablo at",
    disclaimer: "AI-generated answers about the portfolio content; may contain errors.",
    greeting:
      "Hi. I'm this portfolio's assistant. Ask about Pablo's experience, his projects, how to download his CV… or about flotation, mass balances and Eh-pH.",
  },
} as const;

const THUMB_PATHS = {
  up: "M7 10v12 M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",
  down: "M17 14V2 M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
} as const;

type BubbleProps = Msg & {
  bubbleKey: number;
  rating?: "up" | "down";
  copied: boolean;
  onRate: (bubbleKey: number, rating: "up" | "down", bubble: Msg) => void;
  onCopy: (bubbleKey: number, bubble: Msg) => void;
  labels: { up: string; down: string; copy: string; copied: string };
};

type BubbleActionsProps = {
  bubbleKey: number;
  rating?: "up" | "down";
  copied: boolean;
  bubble: Msg;
  onRate: (bubbleKey: number, rating: "up" | "down", bubble: Msg) => void;
  onCopy: (bubbleKey: number, bubble: Msg) => void;
  labels: { up: string; down: string; copy: string; copied: string };
};

function BubbleActions({
  bubbleKey,
  rating,
  copied,
  bubble,
  onRate,
  onCopy,
  labels,
}: BubbleActionsProps) {
  const canRate = Boolean(bubble.mode);
  return (
    <div className="flex items-center gap-1 px-1">
      {canRate
        ? (["up", "down"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-label={value === "up" ? labels.up : labels.down}
              aria-pressed={rating === value}
              disabled={Boolean(rating)}
              onClick={() => onRate(bubbleKey, value, bubble)}
              className={`rounded p-1 text-muted transition-colors enabled:hover:text-accent disabled:cursor-default ${
                rating === value ? "text-accent" : ""
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d={THUMB_PATHS[value]} />
              </svg>
            </button>
          ))
        : null}
      <button
        type="button"
        aria-label={copied ? labels.copied : labels.copy}
        onClick={() => onCopy(bubbleKey, bubble)}
        className="rounded p-1 text-muted transition-colors hover:text-accent"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
        >
          {copied ? (
            <path d="M20 6 9 17l-5-5" />
          ) : (
            <>
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}

function ChatBubble({
  role,
  content,
  mode,
  sources,
  bubbleKey,
  rating,
  copied,
  onRate,
  onCopy,
  labels,
}: BubbleProps) {
  const isUser = role === "user";
  const bubble: Msg = { role, content, mode, sources };
  return (
    <div className={`flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[85%] px-3 py-2 text-xs leading-relaxed ${
          isUser ? "whitespace-pre-wrap bg-ink text-bg" : "border border-line bg-surface text-ink"
        }`}
      >
        {isUser ? content : <Markdown>{content}</Markdown>}
      </div>
      {role === "assistant" ? (
        <BubbleActions
          bubbleKey={bubbleKey}
          rating={rating}
          copied={copied}
          bubble={bubble}
          onRate={onRate}
          onCopy={onCopy}
          labels={labels}
        />
      ) : null}
    </div>
  );
}

export function AssistantChat({ email }: { email: string }) {
  const path = usePathname();
  const english = path === "/en";
  const t = english ? COPY.en : COPY.es;
  const storageKey = `${STORAGE_BASE}:${path}`;
  const ratingsKey = `${RATINGS_BASE}:${path}`;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratings, setRatings] = useState<Record<number, "up" | "down">>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [jumpAvailable, setJumpAvailable] = useState(false);
  const idRef = useRef(1);
  const copiedTimer = useRef<number | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Restaurar conversación + votos al montar (post-hidratación: sin mismatch SSR).
  useEffect(() => {
    const restored = sanitizeStored(readJson(storageKey));
    setMessages(restored);
    const storedRatings = readJson(ratingsKey);
    if (storedRatings && typeof storedRatings === "object" && !Array.isArray(storedRatings)) {
      const clean: Record<number, "up" | "down"> = {};
      for (const [key, value] of Object.entries(storedRatings as Record<string, unknown>)) {
        if ((value === "up" || value === "down") && Number.isFinite(Number(key))) {
          clean[Number(key)] = value;
        }
      }
      setRatings(clean);
    }
    // idRef continúa tras los ids restaurados para no pisar claves React.
    const maxId = restored.reduce((acc, msg) => Math.max(acc, msg.id ?? 0), 0);
    idRef.current = Math.max(1, maxId + 1);
  }, [storageKey, ratingsKey]);

  // Persistir conversación (máx 40 mensajes, sin contenido del input).
  useEffect(() => {
    try {
      if (messages.length === 0) window.sessionStorage.removeItem(storageKey);
      else window.sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // almacenamiento lleno: la conversación vive solo en memoria
    }
  }, [messages, storageKey]);

  // Persistir votos.
  useEffect(() => {
    try {
      if (Object.keys(ratings).length === 0) window.sessionStorage.removeItem(ratingsKey);
      else window.sessionStorage.setItem(ratingsKey, JSON.stringify(ratings));
    } catch {
      // silencioso: el voto ya viajó a telemetría
    }
  }, [ratings, ratingsKey]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        fabRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Autoscroll respetuoso: solo si el usuario está cerca del final.
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages y open son el gatillo del scroll, no valores usados dentro
  useEffect(() => {
    const list = listRef.current;
    if (list && !jumpAvailable) list.scrollTo({ top: list.scrollHeight });
  }, [messages, open, jumpAvailable]);

  useEffect(
    () => () => {
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  function handleListScroll() {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    setJumpAvailable(distance > 160);
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const userMsg: Msg = { id: idRef.current++, role: "user", content: question };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale: english ? "en" : "es",
          messages: next.slice(-10).map(({ role, content }) => ({ role, content })),
        }),
      });
      if (!response.ok) throw new Error("assistant");
      const data = (await response.json()) as {
        reply?: string;
        mode?: string;
        sources?: string[];
      };
      const assistantMsg = toAssistantMsg(data, `${t.error} ${email}`, idRef.current++);
      setMessages([...next, assistantMsg]);
    } catch {
      setMessages([
        ...next,
        { id: idRef.current++, role: "assistant", content: `${t.error} ${email}` },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function sendRating(index: number, rating: "up" | "down", bubble: Msg) {
    if (ratings[index]) return;
    setRatings((current) => ({ ...current, [index]: rating }));
    void fetch("/api/assistant/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rating,
        mode: bubble.mode,
        sources: bubble.sources,
        locale: english ? "en" : "es",
        page: path,
      }),
    }).catch(() => {
      // La telemetría no merece interrumpir al usuario.
    });
  }

  function copyBubble(index: number, bubble: Msg) {
    const done = () => {
      setCopiedId(index);
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopiedId(null), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(bubble.content).then(done).catch(done);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = bubble.content;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(textarea);
    }
    done();
  }

  function clearConversation() {
    setMessages([]);
    setRatings({});
    idRef.current = 1;
    try {
      window.sessionStorage.removeItem(storageKey);
      window.sessionStorage.removeItem(ratingsKey);
    } catch {
      // nada que limpiar
    }
    inputRef.current?.focus();
  }

  const suggestions = suggestionsFor(path, english);
  const bubbles: Msg[] = [{ id: GREETING_ID, role: "assistant", content: t.greeting }, ...messages];

  return (
    <>
      {open ? (
        <div
          role="dialog"
          aria-label={t.title}
          className="fixed bottom-24 right-4 z-40 flex max-h-[74vh] w-[min(92vw,23.5rem)] flex-col border border-line bg-bg shadow-2xl sm:bottom-28 sm:right-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <AssistantAvatar size={36} active />
              <div className="min-w-0">
                <p className="font-serif text-sm font-semibold text-ink">{t.title}</p>
                <p className="flex items-center gap-1.5 text-[10px] leading-tight text-muted">
                  <span
                    aria-hidden="true"
                    className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
                  />
                  {t.online}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearConversation}
              aria-label={t.clear}
              className="border border-line px-2 py-2 text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                fabRef.current?.focus();
              }}
              aria-label={t.close}
              className="border border-line px-2.5 py-2 text-sm leading-none text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              ref={listRef}
              aria-live="polite"
              onScroll={handleListScroll}
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-3"
            >
              {bubbles.map((bubble) => {
                const bubbleKey = bubble.id ?? GREETING_ID;
                const isAssistant = bubble.role === "assistant";
                const bubbleNode = (
                  <ChatBubble
                    key={bubbleKey}
                    bubbleKey={bubbleKey}
                    rating={ratings[bubbleKey]}
                    copied={copiedId === bubbleKey}
                    onRate={sendRating}
                    onCopy={copyBubble}
                    labels={{ up: t.useful, down: t.notUseful, copy: t.copy, copied: t.copied }}
                    {...bubble}
                  />
                );
                return isAssistant ? (
                  <div key={bubbleKey} className="flex items-end gap-2">
                    <AssistantAvatar size={22} />
                    {bubbleNode}
                  </div>
                ) : (
                  bubbleNode
                );
              })}
              {messages.length === 0 ? (
                <div className="mt-1 flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void send(suggestion)}
                      className="border border-line bg-bg px-2 py-1.5 text-[11px] text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
              {busy ? <p className="text-[11px] text-muted">{t.thinking}</p> : null}
            </div>
            {jumpAvailable ? (
              <button
                type="button"
                onClick={() =>
                  listRef.current?.scrollTo({
                    top: listRef.current.scrollHeight,
                    behavior: "smooth",
                  })
                }
                aria-label={t.jump}
                className="absolute bottom-2 right-3 border border-line bg-bg/95 p-1.5 text-ink shadow transition-colors hover:border-accent hover:text-accent"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M12 5v14" />
                  <path d="m19 12-7 7-7-7" />
                </svg>
              </button>
            ) : null}
          </div>
          <form
            className="flex gap-2 border-t border-line p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <label htmlFor="assistant-input" className="sr-only">
              {t.placeholder}
            </label>
            <input
              id="assistant-input"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void send(input);
                }
              }}
              maxLength={600}
              autoComplete="off"
              placeholder={t.placeholder}
              className="min-w-0 flex-1 border border-line bg-bg px-3 py-2 text-xs text-ink outline-none placeholder:text-muted focus:border-accent"
            />
            <button
              type="submit"
              disabled={busy}
              className="bg-ink px-3 py-2 text-xs font-semibold text-bg transition-opacity disabled:opacity-40"
            >
              {t.send}
            </button>
          </form>
          <p className="border-t border-line px-4 py-2 text-[10px] leading-snug text-muted">
            {t.disclaimer}
          </p>
        </div>
      ) : null}
      <button
        ref={fabRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.fab}
        aria-expanded={open}
        className="fixed bottom-5 right-4 z-40 flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:bottom-6 sm:right-6"
      >
        <AssistantAvatar size={56} active />
      </button>
    </>
  );
}
