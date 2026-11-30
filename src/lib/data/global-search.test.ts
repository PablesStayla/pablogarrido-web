import { describe, expect, it } from "vitest";
import { adminGlobalSearch, toHit } from "./global-search";

describe("toHit (mapeo fila → resultado)", () => {
  it("proyecto enlaza por título y muestra categoría y año", () => {
    expect(toHit.project({ title: "Flotación & Co", category: "Simulación", year: 2025 })).toEqual({
      entity: "Proyecto",
      title: "Flotación & Co",
      detail: "Simulación · 2025",
      href: "/admin/proyectos?q=Flotaci%C3%B3n%20%26%20Co",
    });
  });

  it("curso y plantilla muestran estado con género gramatical", () => {
    expect(toHit.course({ title: "Pourbaix", slug: "pourbaix", status: "published" }).detail).toBe(
      "pourbaix · publicado",
    );
    expect(toHit.template({ title: "Balance", slug: "balance", status: "published" }).detail).toBe(
      "balance · publicada",
    );
    expect(toHit.course({ title: "X", slug: "x", status: "draft" }).detail).toBe("x · borrador");
  });

  it("experiencia, formación y mensaje usan su campo identificador", () => {
    expect(toHit.experience({ role: "Metalurgista", company: "Codelco", period: "2024" })).toEqual({
      entity: "Experiencia",
      title: "Metalurgista",
      detail: "Codelco · 2024",
      href: "/admin/experiencia?q=Metalurgista",
    });
    expect(toHit.education({ degree: "Ing. Civil", school: "USACH", period: "2020" }).href).toBe(
      "/admin/educacion?q=Ing.%20Civil",
    );
    expect(toHit.message({ name: "Ana", email: "ana@example.com" })).toEqual({
      entity: "Mensaje",
      title: "Ana",
      detail: "ana@example.com",
      href: "/admin/mensajes?q=ana%40example.com",
    });
  });
});

describe("adminGlobalSearch", () => {
  it("una consulta vacía no toca la base de datos", async () => {
    expect(await adminGlobalSearch("   ")).toEqual([]);
  });
});
