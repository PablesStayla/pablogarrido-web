"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";

const loadAssistantChat = () =>
  import("@/components/assistant-chat").then((mod) => mod.AssistantChat);

const LazyAssistantChat = dynamic(loadAssistantChat, { ssr: false });

/**
 * Botón flotante ligero del asistente: precarga el chunk en hover/focus y
 * monta el diálogo completo bajo demanda al primer clic (`bundle-conditional`).
 */
export function AssistantChatLauncher({ email }: { email: string }) {
  const pathname = usePathname();
  const [activated, setActivated] = useState(false);

  if (activated) {
    return <LazyAssistantChat email={email} initialOpen />;
  }

  const label = pathname === "/en" ? "Open assistant" : "Abrir asistente";
  const preload = () => {
    void loadAssistantChat();
  };

  return (
    <button
      type="button"
      onClick={() => setActivated(true)}
      onMouseEnter={preload}
      onFocus={preload}
      aria-label={label}
      aria-expanded={false}
      className="fixed bottom-5 right-4 z-40 flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:bottom-6 sm:right-6"
    >
      <AssistantAvatar size={56} active />
    </button>
  );
}
