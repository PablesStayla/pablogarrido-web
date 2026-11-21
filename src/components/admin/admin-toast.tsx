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
];

function toastFromParams(params: URLSearchParams): Toast | null {
  const error = params.get("error");
  if (error) {
    return { kind: "error", message: errorText(error) ?? "No se pudo completar la acción." };
  }
  for (const [param, message] of SUCCESS_MESSAGES) {
    if (params.has(param)) return { kind: "success", message };
  }
  if (params.get("saved") === "password") {
    return { kind: "success", message: "Contraseña actualizada." };
  }
  if (params.has("saved")) return { kind: "success", message: "Cambios guardados." };
  return null;
}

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

  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      aria-live={toast.kind === "error" ? "assertive" : "polite"}
      className={`fixed top-20 right-4 left-4 z-[80] flex items-start gap-3 border bg-bg px-4 py-3 text-sm shadow-lg sm:left-auto sm:max-w-sm ${
        toast.kind === "error" ? "border-signal/50 text-signal" : "border-accent/40 text-ink"
      }`}
    >
      <Icon
        path={toast.kind === "error" ? icons.x : icons.check}
        className={`mt-0.5 size-4 shrink-0 ${toast.kind === "error" ? "text-signal" : "text-accent"}`}
      />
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
