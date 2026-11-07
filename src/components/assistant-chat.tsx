"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const COPY = {
  es: {
    fab: "Abrir asistente",
    close: "Cerrar asistente",
    title: "Asistente de Pablo",
    tagline: "IA del portafolio",
    placeholder: "Pregúntame sobre Pablo o la ingeniería…",
    send: "Enviar",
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

function ChatBubble({ role, content }: Msg) {
  const isUser = role === "user";
  return (
    <p
      className={`max-w-[85%] whitespace-pre-wrap px-3 py-2 text-xs leading-relaxed ${
        isUser ? "self-end bg-ink text-bg" : "self-start border border-line bg-surface text-ink"
      }`}
    >
      {content}
    </p>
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
    const next = [...messages, { role: "user", content: question } as Msg];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale: english ? "en" : "es",
          messages: next.slice(-10),
        }),
      });
      if (!response.ok) throw new Error("assistant");
      const data = (await response.json()) as { reply?: string };
      setMessages([...next, { role: "assistant", content: data.reply ?? `${t.error} ${email}` }]);
    } catch {
      setMessages([...next, { role: "assistant", content: `${t.error} ${email}` }]);
    } finally {
      setBusy(false);
    }
  }

  const bubbles: Msg[] = [{ role: "assistant", content: t.greeting }, ...messages];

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
            {bubbles.map((bubble) => (
              <ChatBubble key={`${bubble.role}-${bubble.content.slice(0, 24)}`} {...bubble} />
            ))}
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
