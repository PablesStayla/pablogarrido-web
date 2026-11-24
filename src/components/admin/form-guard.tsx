"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Vigila cualquier formulario editable del panel: muestra una barra de guardado
 * flotante y protege la navegación cuando hay cambios sin enviar.
 */
function guardedForm(target: EventTarget | null): HTMLFormElement | null {
  const form = (target as HTMLElement | null)?.closest("form") ?? null;
  return form && form.dataset.adminGuard !== "off" ? form : null;
}

function isSameOriginPath(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

function isInterceptableAnchor(anchor: HTMLAnchorElement): boolean {
  return anchor.target !== "_blank" && !anchor.hasAttribute("download");
}

function extractInternalHref(anchor: HTMLAnchorElement): string | null {
  if (!isInterceptableAnchor(anchor)) return null;
  const href = anchor.getAttribute("href") ?? "";
  return isSameOriginPath(href) ? href : null;
}

/** Enlaces internos que descartan el formulario al navegar. */
function internalLeaveHref(target: EventTarget | null): string | null {
  if (!(target instanceof HTMLElement)) return null;
  const anchor = target.closest("a");
  return anchor ? extractInternalHref(anchor) : null;
}

function GuardActions({
  pendingHref,
  onDiscard,
  onSave,
  onStay,
  onLeave,
}: {
  pendingHref: string | null;
  onDiscard: () => void;
  onSave: () => void;
  onStay: () => void;
  onLeave: () => void;
}) {
  if (pendingHref) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onStay}
          className="inline-flex min-h-11 items-center border border-line px-4 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          Seguir editando
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex min-h-11 items-center bg-signal px-5 text-xs font-medium text-bg transition-opacity hover:opacity-90"
        >
          Salir sin guardar
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onDiscard}
        className="inline-flex min-h-11 items-center border border-line px-4 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        Descartar
      </button>
      <button
        type="button"
        onClick={onSave}
        className="inline-flex min-h-11 items-center bg-ink px-5 text-xs font-medium text-bg transition-colors hover:bg-accent"
      >
        Guardar cambios
      </button>
    </div>
  );
}

function useDirtyFormListeners(
  formRef: React.RefObject<HTMLFormElement | null>,
  onDirty: (dirty: boolean) => void,
  onPendingHref: (href: string | null) => void,
) {
  useEffect(() => {
    function onEdit(event: Event) {
      const form = guardedForm(event.target);
      if (!form) return;
      formRef.current = form;
      onDirty(true);
    }

    function onSubmit() {
      formRef.current = null;
      onDirty(false);
      onPendingHref(null);
    }

    function onClick(event: MouseEvent) {
      if (!formRef.current) return;
      const href = internalLeaveHref(event.target);
      if (!href) return;
      event.preventDefault();
      onPendingHref(href);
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
  }, [formRef, onDirty, onPendingHref]);
}

export function AdminFormGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia al cambiar de ruta
  useEffect(() => {
    formRef.current = null;
    setDirty(false);
    setPendingHref(null);
  }, [pathname]);

  useDirtyFormListeners(formRef, setDirty, setPendingHref);

  if (!dirty) return null;

  function resetGuard() {
    formRef.current = null;
    setDirty(false);
    setPendingHref(null);
  }

  return (
    <section
      aria-label="Cambios sin guardar"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-bg/95 px-4 py-3 shadow-[0_-8px_30px_rgb(0_0_0/0.08)] backdrop-blur lg:left-[17rem]"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted">
          <span aria-hidden="true" className="size-2 rounded-full bg-signal" />
          {pendingHref
            ? "Tienes cambios sin guardar. ¿Salir de todos modos?"
            : "Cambios sin guardar"}
        </p>
        <GuardActions
          pendingHref={pendingHref}
          onDiscard={() => {
            formRef.current?.reset();
            resetGuard();
          }}
          onSave={() => formRef.current?.requestSubmit()}
          onStay={() => setPendingHref(null)}
          onLeave={() => {
            const target = pendingHref;
            resetGuard();
            if (target) router.push(target);
          }}
        />
      </div>
    </section>
  );
}
