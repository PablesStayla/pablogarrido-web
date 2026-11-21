"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Vigila cualquier formulario editable del panel: muestra una barra de guardado
 * flotante y protege la navegación cuando hay cambios sin enviar.
 */
function guardedForm(target: EventTarget | null): HTMLFormElement | null {
  const form = (target as HTMLElement | null)?.closest("form") ?? null;
  return form && form.dataset.adminGuard !== "off" ? form : null;
}

/** Enlaces internos que descartan el formulario al navegar. */
function leavesApp(anchor: HTMLAnchorElement): boolean {
  const href = anchor.getAttribute("href") ?? "";
  return (
    href.startsWith("/") &&
    !href.startsWith("//") &&
    anchor.target !== "_blank" &&
    !anchor.hasAttribute("download")
  );
}

export function AdminFormGuard() {
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [dirty, setDirty] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia al cambiar de ruta
  useEffect(() => {
    formRef.current = null;
    setDirty(false);
  }, [pathname]);

  useEffect(() => {
    function onEdit(event: Event) {
      const form = guardedForm(event.target);
      if (!form) return;
      formRef.current = form;
      setDirty(true);
    }

    function onSubmit() {
      formRef.current = null;
      setDirty(false);
    }

    function onClick(event: MouseEvent) {
      if (!formRef.current) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor || !leavesApp(anchor)) return;
      if (!window.confirm("Tienes cambios sin guardar. ¿Salir de todos modos?")) {
        event.preventDefault();
      }
    }

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!formRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }

    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);

  if (!dirty) return null;

  return (
    <section
      aria-label="Cambios sin guardar"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-bg/95 px-4 py-3 shadow-[0_-8px_30px_rgb(0_0_0/0.08)] backdrop-blur lg:left-[17rem]"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted">
          <span aria-hidden="true" className="size-2 rounded-full bg-signal" />
          Cambios sin guardar
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              formRef.current?.reset();
              formRef.current = null;
              setDirty(false);
            }}
            className="inline-flex min-h-11 items-center border border-line px-4 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            Descartar
          </button>
          <button
            type="button"
            onClick={() => formRef.current?.requestSubmit()}
            className="inline-flex min-h-11 items-center bg-ink px-5 text-xs font-medium text-bg transition-colors hover:bg-accent"
          >
            Guardar cambios
          </button>
        </div>
      </div>
    </section>
  );
}
