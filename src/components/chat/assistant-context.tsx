"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AssistantCopy,
  type AssistantMsg,
  type AssistantRating,
  COPY,
  copyTextToClipboard,
  GREETING_ID,
  parseSseEventBlock,
  readSessionJson,
  sanitizeRatings,
  sanitizeStored,
  sessionKeysFor,
  toAssistantMsg,
} from "@/components/chat/assistant-types";
import { suggestionsFor } from "@/lib/assistant/suggestions";

export type AssistantContextValue = {
  state: {
    open: boolean;
    expanded: boolean;
    english: boolean;
    messages: AssistantMsg[];
    bubbles: AssistantMsg[];
    input: string;
    busy: boolean;
    ratings: Record<number, AssistantRating>;
    copiedId: number | null;
    jumpAvailable: boolean;
    suggestions: string[];
    copy: AssistantCopy;
  };
  actions: {
    openPanel: () => void;
    closePanel: () => void;
    toggleExpanded: () => void;
    setInput: (value: string) => void;
    send: (text: string) => Promise<void>;
    retry: (bubbleId: number, question: string) => Promise<void>;
    stop: () => void;
    rate: (bubbleKey: number, rating: AssistantRating, bubble: AssistantMsg) => void;
    copyMessage: (bubbleKey: number, bubble: AssistantMsg) => void;
    clear: () => void;
    scrollToBottom: () => void;
    handleListScroll: () => void;
  };
  meta: {
    listRef: RefObject<HTMLDivElement | null>;
    inputRef: RefObject<HTMLTextAreaElement | null>;
    fabRef: RefObject<HTMLButtonElement | null>;
  };
};

const AssistantContext = createContext<AssistantContextValue | null>(null);

function writeSessionJson(key: string, value: unknown, remove: boolean): void {
  try {
    if (remove) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Almacenamiento lleno o bloqueado: la conversación sigue en memoria.
  }
}

type StreamCallbacks = {
  onMeta: (meta: { mode?: string; sources?: string[]; followUps?: string[] }) => void;
  onDelta: (text: string) => void;
};

function dispatchSseBlock(block: string, callbacks: StreamCallbacks): void {
  const parsed = parseSseEventBlock(block);
  if (!parsed) return;
  if (parsed.event === "meta") {
    callbacks.onMeta(parsed.data as { mode?: string; sources?: string[]; followUps?: string[] });
    return;
  }
  if (parsed.event === "delta" && typeof parsed.data.text === "string") {
    callbacks.onDelta(parsed.data.text);
  }
}

function drainSseBuffer(buffer: string, callbacks: StreamCallbacks): string {
  const blocks = buffer.split("\n\n");
  const remainder = blocks.pop() ?? "";
  for (const block of blocks) dispatchSseBlock(block, callbacks);
  return remainder;
}

async function readSseResponse(response: Response, callbacks: StreamCallbacks): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      buffer = drainSseBuffer(buffer + decoder.decode(next.value, { stream: true }), callbacks);
    }
    if (buffer.trim()) dispatchSseBlock(buffer, callbacks);
  } finally {
    reader.releaseLock();
  }
}

function updateBubble(
  setMessages: Dispatch<SetStateAction<AssistantMsg[]>>,
  replyId: number,
  updater: (msg: AssistantMsg) => AssistantMsg,
): void {
  setMessages((current) => current.map((item) => (item.id === replyId ? updater(item) : item)));
}

function upsertBubble(
  setMessages: Dispatch<SetStateAction<AssistantMsg[]>>,
  nextMsg: AssistantMsg,
): void {
  setMessages((current) => {
    const exists = current.some((item) => item.id === nextMsg.id);
    if (!exists) return [...current, nextMsg];
    return current.map((item) => (item.id === nextMsg.id ? nextMsg : item));
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

type StreamParams = {
  locale: "en" | "es";
  page: string;
  history: AssistantMsg[];
  question: string;
  replyId: number;
  fallback: string;
  rateLimitedMsg: string;
  signal: AbortSignal;
  setMessages: Dispatch<SetStateAction<AssistantMsg[]>>;
};

function makeErrorBubble(
  replyId: number,
  content: string,
  errorKind: "rate_limit" | "network",
  retryText: string,
): AssistantMsg {
  return { id: replyId, role: "assistant", content, errorKind, retryText };
}

async function consumeSseReply(response: Response, params: StreamParams): Promise<void> {
  let receivedText = "";
  let metaSnapshot: { mode?: string; sources?: string[]; followUps?: string[] } = {};
  await readSseResponse(response, {
    onMeta(meta) {
      metaSnapshot = meta;
    },
    onDelta(text) {
      receivedText += text;
      const msg = toAssistantMsg(
        { ...metaSnapshot, reply: receivedText },
        params.fallback,
        params.replyId,
      );
      upsertBubble(params.setMessages, msg);
    },
  });
  if (!receivedText.trim()) {
    upsertBubble(
      params.setMessages,
      makeErrorBubble(params.replyId, params.fallback, "network", params.question),
    );
    return;
  }
  updateBubble(params.setMessages, params.replyId, (prev) =>
    toAssistantMsg({ ...metaSnapshot, reply: prev.content }, params.fallback, params.replyId),
  );
}

async function handleAssistantResponse(response: Response, params: StreamParams): Promise<void> {
  if (response.status === 429) {
    upsertBubble(
      params.setMessages,
      makeErrorBubble(params.replyId, params.rateLimitedMsg, "rate_limit", params.question),
    );
    return;
  }
  if (!response.ok) throw new Error("assistant");
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    await consumeSseReply(response, params);
    return;
  }
  const data = (await response.json()) as {
    reply?: string;
    mode?: string;
    sources?: string[];
    followUps?: string[];
  };
  upsertBubble(params.setMessages, toAssistantMsg(data, params.fallback, params.replyId));
}

async function fetchAndStreamReply(params: StreamParams): Promise<void> {
  try {
    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
      },
      signal: params.signal,
      body: JSON.stringify({
        locale: params.locale,
        page: params.page,
        stream: true,
        messages: params.history.slice(-10).map(({ role, content }) => ({ role, content })),
      }),
    });
    await handleAssistantResponse(response, params);
  } catch (error) {
    if (isAbortError(error)) return;
    upsertBubble(
      params.setMessages,
      makeErrorBubble(params.replyId, params.fallback, "network", params.question),
    );
  }
}

function useAssistantSession(storageKey: string, ratingsKey: string) {
  const [messages, setMessages] = useState<AssistantMsg[]>([]);
  const [ratings, setRatings] = useState<Record<number, AssistantRating>>({});
  const idRef = useRef(1);

  useEffect(() => {
    const restored = sanitizeStored(readSessionJson(storageKey));
    setMessages(restored);
    setRatings(sanitizeRatings(readSessionJson(ratingsKey)));
    const maxId = restored.reduce((acc, msg) => Math.max(acc, msg.id ?? 0), 0);
    idRef.current = Math.max(1, maxId + 1);
  }, [storageKey, ratingsKey]);

  useEffect(() => {
    writeSessionJson(storageKey, messages.slice(-40), messages.length === 0);
  }, [messages, storageKey]);

  useEffect(() => {
    writeSessionJson(ratingsKey, ratings, Object.keys(ratings).length === 0);
  }, [ratings, ratingsKey]);

  return { messages, setMessages, ratings, setRatings, idRef };
}

function usePanelKeyboard(
  open: boolean,
  onClose: () => void,
  inputRef: RefObject<HTMLTextAreaElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, inputRef]);
}

export function AssistantProvider({
  email,
  initialOpen = false,
  children,
}: {
  email: string;
  initialOpen?: boolean;
  children: ReactNode;
}) {
  const path = usePathname() || "/";
  const english = path === "/en";
  const copy = english ? COPY.en : COPY.es;
  const { storageKey, ratingsKey } = sessionKeysFor(english);

  const [open, setOpen] = useState(initialOpen);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [jumpAvailable, setJumpAvailable] = useState(false);

  const copiedTimer = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const { messages, setMessages, ratings, setRatings, idRef } = useAssistantSession(
    storageKey,
    ratingsKey,
  );

  const closePanel = useCallback(() => {
    setOpen(false);
    // En móvil el botón flotante está oculto mientras el panel está abierto:
    // se devuelve el foco en el siguiente frame, cuando ya volvió a mostrarse.
    requestAnimationFrame(() => fabRef.current?.focus());
  }, []);

  const openPanel = useCallback(() => setOpen(true), []);
  const toggleExpanded = useCallback(() => setExpanded((prev) => !prev), []);

  usePanelKeyboard(open, closePanel, inputRef);

  // biome-ignore lint/correctness/useExhaustiveDependencies: messages y open disparan el autoscroll al final
  useEffect(() => {
    const list = listRef.current;
    if (list && !jumpAvailable) list.scrollTo({ top: list.scrollHeight });
  }, [messages, open, jumpAvailable]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const handleListScroll = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    setJumpAvailable(list.scrollHeight - list.scrollTop - list.clientHeight > 160);
  }, []);

  const scrollToBottom = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }, []);

  const executeTurn = useCallback(
    async (history: AssistantMsg[], question: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy(true);
      const replyId = idRef.current++;
      await fetchAndStreamReply({
        locale: english ? "en" : "es",
        page: path,
        history,
        question,
        replyId,
        fallback: `${copy.error} ${email}`,
        rateLimitedMsg: copy.rateLimited,
        signal: controller.signal,
        setMessages,
      });
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    },
    [english, path, copy.error, copy.rateLimited, email, idRef, setMessages],
  );

  const send = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || busy) return;
      const next = [...messages, { id: idRef.current++, role: "user" as const, content: question }];
      setMessages(next);
      setInput("");
      await executeTurn(next, question);
    },
    [busy, messages, idRef, setMessages, executeTurn],
  );

  const retry = useCallback(
    async (bubbleId: number, question: string) => {
      if (busy) return;
      const trimmed = messages.filter((item) => item.id !== bubbleId);
      setMessages(trimmed);
      await executeTurn(trimmed, question);
    },
    [busy, messages, setMessages, executeTurn],
  );

  const rate = useCallback(
    (bubbleKey: number, rating: AssistantRating, bubble: AssistantMsg) => {
      if (ratings[bubbleKey]) return;
      setRatings((current) => ({ ...current, [bubbleKey]: rating }));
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
      }).catch(() => {});
    },
    [ratings, english, path, setRatings],
  );

  const copyMessage = useCallback((bubbleKey: number, bubble: AssistantMsg) => {
    copyTextToClipboard(bubble.content, () => {
      setCopiedId(bubbleKey);
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setMessages([]);
    setRatings({});
    idRef.current = 1;
    writeSessionJson(storageKey, null, true);
    writeSessionJson(ratingsKey, null, true);
    inputRef.current?.focus();
  }, [storageKey, ratingsKey, idRef, setMessages, setRatings]);

  const bubbles = useMemo<AssistantMsg[]>(
    () => [{ id: GREETING_ID, role: "assistant", content: copy.greeting }, ...messages],
    [copy.greeting, messages],
  );

  const suggestions = useMemo(() => suggestionsFor(path, english), [path, english]);

  const value = useMemo<AssistantContextValue>(
    () => ({
      state: {
        open,
        expanded,
        english,
        messages,
        bubbles,
        input,
        busy,
        ratings,
        copiedId,
        jumpAvailable,
        suggestions,
        copy,
      },
      actions: {
        openPanel,
        closePanel,
        toggleExpanded,
        setInput,
        send,
        retry,
        stop,
        rate,
        copyMessage,
        clear,
        scrollToBottom,
        handleListScroll,
      },
      meta: { listRef, inputRef, fabRef },
    }),
    [
      open,
      expanded,
      english,
      messages,
      bubbles,
      input,
      busy,
      ratings,
      copiedId,
      jumpAvailable,
      suggestions,
      copy,
      openPanel,
      closePanel,
      toggleExpanded,
      send,
      retry,
      stop,
      rate,
      copyMessage,
      clear,
      scrollToBottom,
      handleListScroll,
    ],
  );

  return <AssistantContext value={value}>{children}</AssistantContext>;
}

/** Consume el contexto del asistente con React 19 `use()`. */
export function useAssistant(): AssistantContextValue {
  const ctx = use(AssistantContext);
  if (!ctx) throw new Error("useAssistant debe usarse dentro de Assistant.Provider");
  return ctx;
}
