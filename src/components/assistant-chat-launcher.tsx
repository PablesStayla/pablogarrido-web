"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";

const loadAssistantChat = () =>
  import("@/components/assistant-chat").then((mod) => mod.AssistantChat);

const FAB_CLASS =
  "fixed bottom-5 right-4 z-40 flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:bottom-6 sm:right-6";

function launcherLabel(pathname: string | null): string {
  return pathname === "/en" ? "Open assistant" : "Abrir asistente";
}

/**
 * Botón mientras llega el código del chat: el mismo botón con un anillo de
 * carga, para que el primer clic dé respuesta visual inmediata (antes el
 * botón desaparecía hasta que el diálogo estaba listo).
 */
function LoadingLauncher() {
  const pathname = usePathname();
  return (
    <button
      type="button"
      disabled
      aria-busy="true"
      aria-label={launcherLabel(pathname)}
      className={`${FAB_CLASS} cursor-progress`}
    >
      <AssistantAvatar size={56} active />
      <span
        aria-hidden="true"
        className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent motion-reduce:animate-none"
      />
    </button>
  );
}

const LazyAssistantChat = dynamic(loadAssistantChat, {
  ssr: false,
  loading: () => <LoadingLauncher />,
});

/** Precarga el chunk del chat cuando el navegador está libre tras cargar la página. */
function usePreloadWhenIdle(preload: () => void) {
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(preload, 2500);
    return () => window.clearTimeout(timer);
  }, [preload]);
}

const preloadAssistantChat = () => {
  void loadAssistantChat();
};

/**
 * Botón flotante ligero del asistente: precarga el chunk en reposo, al pasar
 * el cursor, al tocar o al enfocar, y monta el diálogo al primer clic.
 */
export function AssistantChatLauncher({ email }: { email: string }) {
  const pathname = usePathname();
  const [activated, setActivated] = useState(false);
  usePreloadWhenIdle(preloadAssistantChat);

  if (activated) {
    return <LazyAssistantChat email={email} initialOpen />;
  }

  return (
    <button
      type="button"
      onClick={() => setActivated(true)}
      onMouseEnter={preloadAssistantChat}
      onPointerDown={preloadAssistantChat}
      onFocus={preloadAssistantChat}
      aria-label={launcherLabel(pathname)}
      aria-expanded={false}
      className={FAB_CLASS}
    >
      <AssistantAvatar size={56} active />
    </button>
  );
}
