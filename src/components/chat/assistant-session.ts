"use client";

/** Persistencia en sessionStorage de la conversación y valoraciones, y atajos de teclado del panel. */
import { type RefObject, useEffect, useRef, useState } from "react";
import {
  type AssistantMsg,
  type AssistantRating,
  readSessionJson,
  sanitizeRatings,
  sanitizeStored,
} from "@/components/chat/assistant-types";

export function writeSessionJson(key: string, value: unknown, remove: boolean): void {
  try {
    if (remove) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Almacenamiento lleno o bloqueado: la conversación sigue en memoria.
  }
}

export function useAssistantSession(storageKey: string, ratingsKey: string) {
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

export function usePanelKeyboard(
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
