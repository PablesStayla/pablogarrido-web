"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAdminWorkspace } from "@/components/admin/admin-workspace";
import { Icon, icons } from "@/components/icons";

const SEQUENCES: Record<string, { href: string; label: string }> = {
  d: { href: "/admin", label: "Dashboard" },
  a: { href: "/admin/analitica", label: "Analítica" },
  p: { href: "/admin/proyectos", label: "Proyectos" },
  m: { href: "/admin/mensajes", label: "Mensajes" },
  c: { href: "/admin/cursos", label: "Cursos" },
  t: { href: "/admin/plantillas", label: "Plantillas" },
  v: { href: "/admin/ventas", label: "Ventas" },
  e: { href: "/admin/seo", label: "Auditoría SEO" },
  h: { href: "/admin/estado", label: "Estado del servicio" },
  o: { href: "/admin/sistema", label: "Centro del sistema" },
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

function hasModifierKey(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey;
}

function syncDialogOpen(dialog: HTMLDialogElement | null, open: boolean): void {
  if (!dialog) return;
  if (open === dialog.open) return;
  if (open) dialog.showModal();
  else dialog.close();
}

/** Atajos globales: `?` abre la ayuda y `g` + letra navega a una sección. */
function useGlobalShortcuts(
  router: ReturnType<typeof useRouter>,
  setShortcutsOpen: (open: boolean) => void,
) {
  const sequence = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    function handleCombo(key: string): boolean {
      if (key === "?") {
        setShortcutsOpen(true);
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
      if (hasModifierKey(event) || isTyping(event.target)) return;
      if (handleCombo(event.key)) event.preventDefault();
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      reset();
    };
  }, [setShortcutsOpen, router]);
}

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-start justify-center px-4 pt-[16vh]">
      <div className="w-full max-w-md border border-line bg-bg shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 id="admin-shortcuts-title" className="flex items-center gap-2 font-serif text-lg">
            <Icon path={icons.keyboard} className="size-4 text-accent" />
            Atajos de teclado
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex size-11 items-center justify-center text-muted transition-colors hover:text-accent"
            aria-label="Cerrar atajos de teclado"
          >
            <Icon path={icons.x} />
          </button>
        </div>
        <dl className="divide-y divide-line px-4 py-2">
          {HELP_ROWS.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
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
  );
}

/** Atajos `g` + tecla y diálogo de ayuda con `?` integrados en AdminWorkspace. */
export function AdminShortcuts() {
  const router = useRouter();
  const { state, actions } = useAdminWorkspace();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    syncDialogOpen(dialogRef.current, state.shortcutsOpen);
  }, [state.shortcutsOpen]);

  useGlobalShortcuts(router, actions.setShortcutsOpen);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: el cierre por teclado lo da el dialog nativo (ESC).
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-shortcuts-title"
      onClose={() => actions.setShortcutsOpen(false)}
      onCancel={() => actions.setShortcutsOpen(false)}
      onClick={(event) => {
        if (event.target === dialogRef.current) actions.setShortcutsOpen(false);
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      <ShortcutsHelp onClose={() => actions.setShortcutsOpen(false)} />
    </dialog>
  );
}
