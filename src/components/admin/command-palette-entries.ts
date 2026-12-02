import { ADMIN_NAV } from "@/components/admin/nav";

export type AdminPaletteEntry = {
  id: string;
  group: string;
  label: string;
  badge?: number;
  onSelect: () => void;
};

/** Cómo se ejecuta cada entrada estática: ruta interna, descarga/URL externa o diálogo. */
type StaticSpec =
  | { id: string; group: string; label: string; kind: "push"; href: string }
  | { id: string; group: string; label: string; kind: "assign"; href: string }
  | { id: string; group: string; label: string; kind: "shortcuts" };

export const PUBLIC_URL =
  process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

export const STATIC_SPECS: StaticSpec[] = [
  {
    id: "new-project",
    group: "Crear",
    label: "Nuevo proyecto",
    kind: "push",
    href: "/admin/proyectos?new=1",
  },
  {
    id: "new-course",
    group: "Crear",
    label: "Nuevo curso",
    kind: "push",
    href: "/admin/cursos?new=1",
  },
  {
    id: "new-template",
    group: "Crear",
    label: "Nueva plantilla",
    kind: "push",
    href: "/admin/plantillas?new=1",
  },
  {
    id: "export-json",
    group: "Acciones",
    label: "Exportar contenido (JSON)",
    kind: "assign",
    href: "/admin/exportar",
  },
  {
    id: "export-sales-csv",
    group: "Acciones",
    label: "Exportar ventas (CSV)",
    kind: "assign",
    href: "/admin/exportar/csv?entity=sales",
  },
  {
    id: "export-messages-csv",
    group: "Acciones",
    label: "Exportar mensajes (CSV)",
    kind: "assign",
    href: "/admin/exportar/csv?entity=messages",
  },
  {
    id: "export-audit-csv",
    group: "Acciones",
    label: "Exportar auditoría (CSV)",
    kind: "assign",
    href: "/admin/exportar/csv?entity=audit",
  },
  {
    id: "history",
    group: "Acciones",
    label: "Historial de cambios",
    kind: "push",
    href: "/admin/historial",
  },
  { id: "shortcuts", group: "Acciones", label: "Ver atajos de teclado", kind: "shortcuts" },
  {
    id: "public-site",
    group: "Acciones",
    label: "Ver sitio público",
    kind: "assign",
    href: PUBLIC_URL,
  },
];

export type PaletteContext = {
  unread: number;
  pendingSuggestions: number;
  /** Navega dentro del panel y cierra la paleta. */
  push: (href: string) => () => void;
  /** Salta a una URL completa (descarga o sitio público) y cierra la paleta. */
  assign: (url: string) => () => void;
  openShortcuts: () => void;
};

function navBadge(
  badge: (typeof ADMIN_NAV)[number]["items"][number]["badge"],
  unread: number,
  pendingSuggestions: number,
): number {
  if (badge === "messages") return unread;
  if (badge === "suggestions") return pendingSuggestions;
  return 0;
}

function navigationEntries(ctx: PaletteContext): AdminPaletteEntry[] {
  return ADMIN_NAV.flatMap((group) =>
    group.items.map((item) => ({
      id: item.href,
      group: group.label,
      label: item.label,
      badge: navBadge(item.badge, ctx.unread, ctx.pendingSuggestions),
      onSelect: ctx.push(item.href),
    })),
  );
}

function staticEntry(spec: StaticSpec, ctx: PaletteContext): AdminPaletteEntry {
  const { id, group, label } = spec;
  if (spec.kind === "push") return { id, group, label, onSelect: ctx.push(spec.href) };
  if (spec.kind === "assign") return { id, group, label, onSelect: ctx.assign(spec.href) };
  return { id, group, label, onSelect: ctx.openShortcuts };
}

/** Todas las entradas de la paleta: navegación del panel + crear + acciones. */
export function buildPaletteEntries(ctx: PaletteContext): AdminPaletteEntry[] {
  return [...navigationEntries(ctx), ...STATIC_SPECS.map((spec) => staticEntry(spec, ctx))];
}
