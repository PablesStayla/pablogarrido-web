import { icons } from "@/components/icons";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  badge?: "messages" | "suggestions";
};

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

/** Fuente única de la navegación: sidebar, paleta y migas de pan. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Resumen",
    items: [
      { href: "/admin", label: "Dashboard", icon: icons.dashboard, exact: true },
      { href: "/admin/analitica", label: "Analítica", icon: icons.activity },
    ],
  },
  {
    label: "Contenido",
    items: [
      { href: "/admin/proyectos", label: "Proyectos", icon: icons.folder },
      { href: "/admin/experiencia", label: "Experiencia", icon: icons.briefcase },
      { href: "/admin/educacion", label: "Formación", icon: icons.graduation },
      { href: "/admin/habilidades", label: "Habilidades", icon: icons.tools },
      { href: "/admin/cursos", label: "Cursos", icon: icons.book },
      { href: "/admin/plantillas", label: "Plantillas", icon: icons.download },
    ],
  },
  {
    label: "Operación",
    items: [{ href: "/admin/ventas", label: "Ventas", icon: icons.receipt }],
  },
  {
    label: "Comunicación",
    items: [
      { href: "/admin/mensajes", label: "Mensajes", icon: icons.mail, badge: "messages" },
      {
        href: "/admin/sugerencias",
        label: "Mejora IA",
        icon: icons.sparkles,
        badge: "suggestions",
      },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/admin/auditoria", label: "Auditoría", icon: icons.history },
      { href: "/admin/papelera", label: "Papelera", icon: icons.trash },
      { href: "/admin/ajustes", label: "Ajustes", icon: icons.settings },
    ],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV.flatMap((group) => group.items);

export function isAdminNavActive(item: AdminNavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

export type AdminCrumb = { label: string; href: string };

/** Rutas del panel que no viven en la navegación pero sí en las migas. */
const EXTRA_CRUMB_LABELS: Record<string, string> = {
  buscar: "Buscar",
  historial: "Historial",
};

/** Migas de pan derivadas de la ruta; la página actual no se enlaza. */
export function adminBreadcrumbs(pathname: string): AdminCrumb[] {
  const rest = pathname
    .replace(/^\/admin\/?/, "")
    .replace(/^\/+/, "")
    .replace(/\/$/, "");
  const crumbs: AdminCrumb[] = [{ label: "Panel", href: "/admin" }];
  if (!rest) return crumbs;

  const [section, detail] = rest.split("/");
  const item = ADMIN_NAV_ITEMS.find((entry) => entry.href === `/admin/${section}`);
  crumbs.push({
    label: item?.label ?? EXTRA_CRUMB_LABELS[section] ?? section,
    href: item?.href ?? `/admin/${section}`,
  });
  if (detail) crumbs.push({ label: "Detalle", href: `${pathname}` });
  return crumbs;
}
