"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useAssistantSession,
  usePanelKeyboard,
  writeSessionJson,
} from "@/components/chat/assistant-session";
import { fetchAndStreamReply } from "@/components/chat/assistant-stream";
import {
  type AssistantCopy,
  type AssistantMsg,
  type AssistantRating,
  COPY,
  copyTextToClipboard,
  GREETING_ID,
  sessionKeysFor,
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
