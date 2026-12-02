/** Lectura de la respuesta del asistente (SSE o JSON) y actualización de las burbujas del chat. */
import type { Dispatch, SetStateAction } from "react";
import {
  type AssistantMsg,
  parseSseEventBlock,
  toAssistantMsg,
  toRequestHistory,
} from "@/components/chat/assistant-types";

export type StreamCallbacks = {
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

export function drainSseBuffer(buffer: string, callbacks: StreamCallbacks): string {
  const blocks = buffer.split("\n\n");
  const remainder = blocks.pop() ?? "";
  for (const block of blocks) dispatchSseBlock(block, callbacks);
  return remainder;
}

export async function readSseResponse(
  response: Response,
  callbacks: StreamCallbacks,
): Promise<void> {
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

export function upsertBubble(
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

export type StreamParams = {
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

export function makeErrorBubble(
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

export async function fetchAndStreamReply(params: StreamParams): Promise<void> {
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
        messages: toRequestHistory(params.history),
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
