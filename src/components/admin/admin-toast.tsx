"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorText } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";

type Toast = { kind: "success" | "error"; message: string };

const SUCCESS_MESSAGES: Array<[string, string]> = [
  ["trashed", "Elemento movido a la papelera."],
  ["restored", "Elemento restaurado."],
  ["purged", "Elemento eliminado definitivamente."],
  ["deleted", "Elemento eliminado."],
  ["retried", "Confirmación reintentada."],
  ["created", "Venta manual registrada y aprobada."],
  ["markedRead", "Todos los mensajes marcados como leídos."],
  ["duplicated", "Proyecto duplicado como borrador."],
  ["revalidated", "Caché pública invalidada correctamente."],
  ["sessionsRevoked", "Sesiones en otros dispositivos revocadas."],
];

function countToast(params: URLSearchParams): Toast | null {
  if (params.has("reindexed")) {
    return {
      kind: "success",
      message: `Corpus RAG reindexado (${params.get("reindexed")} fragmentos).`,
    };
  }
  if (params.has("analyticsPurged")) {
    return {
      kind: "success",
      message: `Analítica antigua purgada (${params.get("analyticsPurged")} eventos).`,
    };
  }
  if (params.has("rateLimitsPurged")) {
    return {
      kind: "success",
      message: `Ventanas de rate-limit limpiadas (${params.get("rateLimitsPurged")}).`,
    };
  }
  return null;
}

function flagToast(params: URLSearchParams): Toast | null {
  const matched = SUCCESS_MESSAGES.find(([param]) => params.has(param));
  if (matched) return { kind: "success", message: matched[1] };
  if (!params.has("saved")) return null;
  const saved = params.get("saved");
  return {
    kind: "success",
    message: saved === "password" ? "Contraseña actualizada." : "Cambios guardados.",
  };
}

function toastFromParams(params: URLSearchParams): Toast | null {
  const error = params.get("error");
  if (error) {
    return { kind: "error", message: errorText(error) ?? "No se pudo completar la acción." };
  }
  return countToast(params) ?? flagToast(params);
}

const TOAST_TONE = {
  error: {
    role: "alert" as const,
    live: "assertive" as const,
    box: "border-signal/50 text-signal",
    iconPath: icons.x,
    iconClass: "text-signal",
  },
  success: {
    role: "status" as const,
    live: "polite" as const,
    box: "border-accent/40 text-ink",
    iconPath: icons.check,
    iconClass: "text-accent",
  },
};

/** Lee la URL tras cada navegación del servidor y muestra un aviso efímero. */
export function AdminToast() {
  const pathname = usePathname();
  const lastKey = useRef("");
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const key = `${pathname}?${params.toString()}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    setToast(toastFromParams(params));
  }, [pathname]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  const tone = TOAST_TONE[toast.kind];

  return (
    <div
      role={tone.role}
      aria-live={tone.live}
      className={`fixed top-20 right-4 left-4 z-[80] flex items-start gap-3 border bg-bg px-4 py-3 text-sm shadow-lg sm:left-auto sm:max-w-sm ${tone.box}`}
    >
      <Icon path={tone.iconPath} className={`mt-0.5 size-4 shrink-0 ${tone.iconClass}`} />
      <p className="flex-1 leading-relaxed">{toast.message}</p>
      <button
        type="button"
        onClick={() => setToast(null)}
        aria-label="Cerrar aviso"
        className="-m-2 flex size-11 shrink-0 items-center justify-center text-muted transition-colors hover:text-ink"
      >
        <Icon path={icons.x} className="size-3.5" />
      </button>
    </div>
  );
}
