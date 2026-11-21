import { describe, expect, it } from "vitest";
import {
  buildCourseSearchItem,
  buildDashboardSearchHref,
  buildMessageSearchItem,
  buildProjectSearchItem,
  filterAdminSearchItems,
  normalizeAdminSearchQuery,
  normalizeSearchText,
  tokenizeAdminSearchQuery,
} from "./admin-search";

describe("normalizeAdminSearchQuery y tokenizeAdminSearchQuery", () => {
  it("recorta espacios, acota longitud y descarta valores no string", () => {
    expect(normalizeAdminSearchQuery("  flotación  ")).toBe("flotación");
    expect(normalizeAdminSearchQuery("   ")).toBe("");
    expect(normalizeAdminSearchQuery(undefined)).toBe("");
    expect(normalizeAdminSearchQuery(123)).toBe("");
    expect(normalizeAdminSearchQuery("a".repeat(200))).toHaveLength(120);
  });

  it("normaliza tildes y divide en términos únicos", () => {
    expect(normalizeSearchText("Flotación Cúprica")).toBe("flotacion cuprica");
    expect(tokenizeAdminSearchQuery("  Flotación   cobre flotacion ")).toEqual([
      "flotacion",
      "cobre",
    ]);
    expect(tokenizeAdminSearchQuery("   ")).toEqual([]);
  });
});

describe("builders y filtrado agrupado", () => {
  const items = [
    buildProjectSearchItem({
      id: 1,
      title: "Mojabilidad e infiltración en minerales oxidados",
      category: "CODELCO · Memoria de título",
      year: "2022–2023",
      summary: "8 simulaciones CFD 2D en OpenFOAM sobre capilaridad.",
      tags: ["OpenFOAM", "Hidrometalurgia"],
      featured: true,
    }),
    buildProjectSearchItem({
      id: 2,
      title: "Minihidrociclones en serie",
      category: "UdeC · FONDECYT",
      year: "2024–2025",
      summary: "12 simulaciones en ANSYS Fluent.",
      tags: ["CFD", "ANSYS Fluent"],
      featured: false,
    }),
    buildMessageSearchItem({
      id: 14,
      name: "Camila Rojas",
      email: "camila.rojas@minera.cl",
      body: "Hola Pablo, nos interesa conversar sobre modelamiento CFD.",
      read: false,
    }),
    buildCourseSearchItem({
      id: 7,
      title: "Fundamentos de flotación",
      slug: "fundamentos-de-flotacion",
      summary: "Curso introductorio a química de superficies y reactivos.",
      status: "published",
    }),
    buildCourseSearchItem({
      id: 8,
      title: "Balance de masa aplicado",
      slug: "balance-de-masa",
      summary: "Borrador interno sobre conciliación metalúrgica.",
      status: "draft",
    }),
  ];

  it("construye rutas y metadatos correctos por tipo de entidad", () => {
    expect(items[0].href).toBe("/admin/proyectos#proyecto-1");
    expect(items[0].badge).toBe("Destacado");
    expect(items[2].href).toBe("/admin/mensajes#mensaje-14");
    expect(items[2].badge).toBe("Sin leer");
    expect(items[3].href).toBe("/admin/cursos/7");
    expect(items[3].badge).toBe("Publicado");
    expect(items[4].badge).toBe("Borrador");
  });

  it("encuentra coincidencias sin sensibilidad a tildes o mayúsculas entre categorías", () => {
    const cfd = filterAdminSearchItems(items, "cfd");
    expect(cfd.total).toBe(3);
    expect(cfd.projects.map((p) => p.id)).toEqual([1, 2]);
    expect(cfd.messages.map((m) => m.id)).toEqual([14]);
    expect(cfd.courses).toEqual([]);

    const flotacion = filterAdminSearchItems(items, "flotacion");
    expect(flotacion.total).toBe(1);
    expect(flotacion.courses[0].id).toBe(7);
  });

  it("exige coincidencia de todos los términos ingresados", () => {
    const multi = filterAdminSearchItems(items, "codelco openfoam");
    expect(multi.total).toBe(1);
    expect(multi.projects[0].id).toBe(1);

    const none = filterAdminSearchItems(items, "codelco fluent");
    expect(none.total).toBe(0);
  });

  it("respeta el límite por grupo sin ocultar el conteo total real", () => {
    const manyProjects = Array.from({ length: 10 }, (_, idx) =>
      buildProjectSearchItem({
        id: idx + 1,
        title: `Proyecto metalúrgico ${idx + 1}`,
        category: "Metalurgia",
        year: "2026",
        summary: "Resumen CFD",
        tags: [],
        featured: false,
      }),
    );
    const result = filterAdminSearchItems(manyProjects, "metalurgico", 4);
    expect(result.projects).toHaveLength(4);
    expect(result.total).toBe(10);
  });
});

describe("buildDashboardSearchHref", () => {
  it("genera /admin sin ?q cuando la consulta está vacía y codifica cuando hay texto", () => {
    expect(buildDashboardSearchHref("")).toBe("/admin");
    expect(buildDashboardSearchHref("   ")).toBe("/admin");
    expect(buildDashboardSearchHref("flotación cu")).toBe("/admin?q=flotaci%C3%B3n%20cu");
  });
});
