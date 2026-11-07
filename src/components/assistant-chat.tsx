"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Msg = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  mode?: "llm" | "retrieval";
  sources?: string[];
};

const GREETING_ID = 0;

/** Normaliza la respuesta del asistente: nunca lanza, nunca inventa modo. */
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

const COPY = {
  es: {
    fab: "Abrir asistente",
    close: "Cerrar asistente",
    title: "Asistente de Pablo",
    tagline: "IA del portafolio",
    placeholder: "Pregúntame sobre Pablo o la ingeniería…",
    send: "Enviar",
    useful: "Respuesta útil",
    notUseful: "Respuesta no útil",
    thinking: "Pensando…",
    error: "No pude responder ahora. Escríbeme a",
    disclaimer:
      "Respuestas generadas por IA sobre el contenido del portafolio; pueden contener errores.",
    greeting:
      "Hola. Soy el asistente de este portafolio. Pregúntame por la experiencia de Pablo, sus proyectos, cómo descargar su CV… o por fundamentos de flotación, balances e Eh-pH.",
    suggestions: [
      "¿Cuál es la experiencia de Pablo?",
      "¿Está disponible para oportunidades?",
      "Explícame la flotación",
    ],
  },
  en: {
    fab: "Open assistant",
    close: "Close assistant",
    title: "Pablo's assistant",
    tagline: "Portfolio AI",
    placeholder: "Ask about Pablo or engineering…",
    send: "Send",
    useful: "Helpful answer",
    notUseful: "Unhelpful answer",
    thinking: "Thinking…",
    error: "I couldn't answer right now. Email Pablo at",
    disclaimer: "AI-generated answers about the portfolio content; may contain errors.",
    greeting:
      "Hi. I'm this portfolio's assistant. Ask about Pablo's experience, his projects, how to download his CV… or about flotation, mass balances and Eh-pH.",
    suggestions: [
      "What is Pablo's experience?",
      "Is he available for opportunities?",
      "Explain flotation to me",
    ],
  },
} as const;

type BubbleProps = Msg & {
  bubbleKey: number;
  rating?: "up" | "down";
  onRate: (bubbleKey: number, rating: "up" | "down", bubble: Msg) => void;
  labels: { up: string; down: string };
};

function ChatBubble({
  role,
  content,
  mode,
  sources,
  bubbleKey,
  rating,
  onRate,
  labels,
}: BubbleProps) {
  const isUser = role === "user";
  const canRate = role === "assistant" && Boolean(mode);
  return (
    <div className={`flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap px-3 py-2 text-xs leading-relaxed ${
          isUser ? "bg-ink text-bg" : "border border-line bg-surface text-ink"
        }`}
      >
        {content}
      </p>
      {canRate ? (
        <div className="flex items-center gap-1 px-1">
          {(
            [
              {
                value: "up",
                label: labels.up,
                path: "M7 10v12 M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",
              },
              {
                value: "down",
                label: labels.down,
                path: "M17 14V2 M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
              },
            ] as const
          ).map(({ value, label, path }) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={rating === value}
              disabled={Boolean(rating)}
              onClick={() => onRate(bubbleKey, value, { role, content, mode, sources })}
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
                <path d={path} />
              </svg>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AssistantChat({ email }: { email: string }) {
  const path = usePathname();
  const english = path === "/en";
  const t = english ? COPY.en : COPY.es;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratings, setRatings] = useState<Record<number, "up" | "down">>({});
  const idRef = useRef(1);
  const fabRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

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

  // biome-ignore lint/correctness/useExhaustiveDependencies: el scroll-de-lista debe correr cuando cambia el historial o se abre el panel
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, open]);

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
      setMessages([...next, { role: "assistant", content: `${t.error} ${email}` }]);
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

  const bubbles: Msg[] = [{ id: GREETING_ID, role: "assistant", content: t.greeting }, ...messages];

  return (
    <>
      {open ? (
        <div
          role="dialog"
          aria-label={t.title}
          className="fixed bottom-24 right-4 z-40 flex max-h-[70vh] w-[min(92vw,23rem)] flex-col border border-line bg-bg shadow-2xl sm:bottom-28 sm:right-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p className="font-serif text-sm font-semibold text-ink">{t.title}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted">{t.tagline}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                fabRef.current?.focus();
              }}
              aria-label={t.close}
              className="border border-line px-3 py-2 text-sm leading-none text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <div
            ref={listRef}
            aria-live="polite"
            className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3"
          >
            {bubbles.map((bubble) => {
              const bubbleKey = bubble.id ?? GREETING_ID;
              return (
                <ChatBubble
                  key={bubbleKey}
                  bubbleKey={bubbleKey}
                  rating={ratings[bubbleKey]}
                  onRate={sendRating}
                  labels={{ up: t.useful, down: t.notUseful }}
                  {...bubble}
                />
              );
            })}
            {messages.length === 0 ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {t.suggestions.map((suggestion) => (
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
        className="fixed bottom-5 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-bg shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:bottom-6 sm:right-6"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-6 w-6"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 6 8.38 8.38 0 0 1-3.8-.9L3 21l1.6-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 6-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </button>
    </>
  );
}
