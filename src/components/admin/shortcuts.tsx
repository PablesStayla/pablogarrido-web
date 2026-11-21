"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, icons } from "@/components/icons";

const SEQUENCES: Record<string, { href: string; label: string }> = {
  d: { href: "/admin", label: "Dashboard" },
  a: { href: "/admin/analitica", label: "Analítica" },
  p: { href: "/admin/proyectos", label: "Proyectos" },
  m: { href: "/admin/mensajes", label: "Mensajes" },
  c: { href: "/admin/cursos", label: "Cursos" },
  t: { href: "/admin/plantillas", label: "Plantillas" },
  s: { href: "/admin/ajustes", label: "Ajustes" },
};

const HELP_ROWS: { keys: string[]; label: string }[] = [
  { keys: ["Ctrl/⌘", "K"], label: "Abrir la búsqueda del panel" },
  ...Object.entries(SEQUENCES).map(([key, item]) => ({
    keys: ["G", key.toUpperCase()],
    label: `Ir a ${item.label}`,
  })),
  { keys: ["?"], label: "Mostrar los atajos de arriba" },
];

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/** Atajos `g` + tecla y diálogo de ayuda con `?`. */
export function AdminShortcuts({
  helpOpen,
  onHelpOpenChange,
}: {
  helpOpen: boolean;
  onHelpOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sequence = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (helpOpen && !dialog.open) dialog.showModal();
    if (!helpOpen && dialog.open) dialog.close();
  }, [helpOpen]);

  useEffect(() => {
    function reset() {
      sequence.current = false;
      if (timer.current) clearTimeout(timer.current);
    }

    function startSequence() {
      sequence.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(reset, 1200);
    }

    /** Devuelve true si la tecla se consumió como atajo. */
    function handleCombo(key: string): boolean {
      if (key === "?") {
        onHelpOpenChange(true);
        return true;
      }
      if (key.toLowerCase() === "g") {
        startSequence();
        return true;
      }
      if (!sequence.current) return false;
      reset();
      const target = SEQUENCES[key.toLowerCase()];
      if (!target) return false;
      router.push(target.href);
      return true;
    }

    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) return;
      if (handleCombo(event.key)) event.preventDefault();
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      reset();
    };
  }, [onHelpOpenChange, router]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: el cierre por teclado lo da el dialog nativo (ESC).
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-shortcuts-title"
      onClose={() => onHelpOpenChange(false)}
      onCancel={() => onHelpOpenChange(false)}
      onClick={(event) => {
        if (event.target === dialogRef.current) onHelpOpenChange(false);
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start justify-center px-4 pt-[16vh]">
        <div className="w-full max-w-md border border-line bg-bg shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 id="admin-shortcuts-title" className="flex items-center gap-2 font-serif text-lg">
              <Icon path={icons.keyboard} className="size-4 text-accent" />
              Atajos de teclado
            </h2>
            <button
              type="button"
              onClick={() => onHelpOpenChange(false)}
              className="flex size-11 items-center justify-center text-muted transition-colors hover:text-accent"
              aria-label="Cerrar atajos de teclado"
            >
              <Icon path={icons.x} />
            </button>
          </div>
          <dl className="divide-y divide-line px-4 py-2">
            {HELP_ROWS.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <dt className="text-muted">{row.label}</dt>
                <dd className="flex shrink-0 items-center gap-1">
                  {row.keys.map((key) => (
                    <kbd
                      key={key}
                      className="border border-line bg-surface px-1.5 py-0.5 text-[10px] text-ink"
                    >
                      {key}
                    </kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </dialog>
  );
}
