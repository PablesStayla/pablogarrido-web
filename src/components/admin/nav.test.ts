import { describe, expect, it } from "vitest";
import { ADMIN_NAV_ITEMS, adminBreadcrumbs, isAdminNavActive } from "./nav";

const dashboard = ADMIN_NAV_ITEMS.find((item) => item.href === "/admin");
const projects = ADMIN_NAV_ITEMS.find((item) => item.href === "/admin/proyectos");

describe("adminBreadcrumbs", () => {
  it("en la raíz solo muestra el panel", () => {
    expect(adminBreadcrumbs("/admin")).toEqual([{ label: "Panel", href: "/admin" }]);
  });

  it("añade la sección con su etiqueta de navegación", () => {
    expect(adminBreadcrumbs("/admin/proyectos")).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "Proyectos", href: "/admin/proyectos" },
    ]);
  });

  it("añade un detalle para las subrutas", () => {
    expect(adminBreadcrumbs("/admin/cursos/12")).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "Cursos", href: "/admin/cursos" },
      { label: "Detalle", href: "/admin/cursos/12" },
    ]);
  });

  it("resuelve migas de las secciones nuevas Auditoría SEO y Centro del sistema", () => {
    expect(adminBreadcrumbs("/admin/seo")).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "Auditoría SEO", href: "/admin/seo" },
    ]);
    expect(adminBreadcrumbs("/admin/sistema")).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "Centro del sistema", href: "/admin/sistema" },
    ]);
    expect(adminBreadcrumbs("/admin/estado")).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "Estado del servicio", href: "/admin/estado" },
    ]);
  });

  it("no deja migas vacías fuera de /admin", () => {
    const crumbs = adminBreadcrumbs("/preview");
    expect(crumbs).toEqual([
      { label: "Panel", href: "/admin" },
      { label: "preview", href: "/admin/preview" },
    ]);
  });
});

describe("isAdminNavActive", () => {
  it("marca el dashboard solo en su ruta exacta", () => {
    expect(dashboard && isAdminNavActive(dashboard, "/admin")).toBe(true);
    expect(dashboard && isAdminNavActive(dashboard, "/admin/proyectos")).toBe(false);
  });

  it("marca una sección en sus subrutas", () => {
    expect(projects && isAdminNavActive(projects, "/admin/proyectos/12")).toBe(true);
    expect(projects && isAdminNavActive(projects, "/admin/cursos")).toBe(false);
  });
});
