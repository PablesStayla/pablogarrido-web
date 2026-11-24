import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbJsonLd,
  buildCollectionJsonLd,
  buildCourseStructuredData,
  buildProfilePageJsonLd,
  buildProjectStructuredData,
  buildRootStructuredData,
  serializeJsonLd,
} from "./structured-data";

const SITE = "https://pablogarrido.cl";

describe("structured-data JSON-LD", () => {
  it("escapa etiquetas peligrosas al serializar JSON-LD", () => {
    const serialized = serializeJsonLd({ name: "</script><img src=x>&" });
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");
  });

  it("genera el grafo raíz WebSite + Person enlazado por @id y bilingüe", () => {
    const data = buildRootStructuredData(
      {
        name: "Pablo Garrido",
        title: "Ingeniero Civil Metalúrgico",
        tagline: "Procesos, CFD y analítica de datos.",
        email: "PabloEGarridoM@gmail.com",
        location: "Concepción, Chile",
        github: "https://github.com/PablesStayla",
      },
      SITE,
    );

    expect(data["@graph"]).toHaveLength(2);
    expect(data["@graph"][0]).toMatchObject({
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      inLanguage: ["es-CL", "en"],
      publisher: { "@id": `${SITE}/#person` },
    });
    expect(data["@graph"][1]).toMatchObject({
      "@type": "Person",
      "@id": `${SITE}/#person`,
      sameAs: ["https://github.com/PablesStayla"],
    });
  });

  it("conecta Course y Offer mediante @id consistente junto a FAQPage y BreadcrumbList", () => {
    const data = buildCourseStructuredData(
      {
        slug: "cinetica-flotacion",
        title: "Cinética de flotación",
        summary: "Modelamiento cinético aplicado a celdas de flotación.",
        priceClp: 35000,
      },
      SITE,
    );

    const course = data["@graph"].find((node) => node["@type"] === "Course") as Record<
      string,
      unknown
    >;
    const offer = data["@graph"].find((node) => node["@type"] === "Offer") as Record<
      string,
      unknown
    >;
    const faq = data["@graph"].find((node) => node["@type"] === "FAQPage");
    const breadcrumbs = data["@graph"].find((node) => node["@type"] === "BreadcrumbList");

    expect(course["@id"]).toBe(`${SITE}/cursos/cinetica-flotacion#course`);
    expect(offer["@id"]).toBe(`${SITE}/cursos/cinetica-flotacion#offer`);
    expect(offer.itemOffered).toEqual({ "@id": course["@id"] });
    expect(course.offers).toEqual({ "@id": offer["@id"] });
    expect(faq).toBeDefined();
    expect(breadcrumbs).toBeDefined();
  });

  it("emite SoftwareApplication para simuladores interactivos y CreativeWork para el resto", () => {
    const base = {
      slug: "simulacion-metalurgica-flotacion-pourbaix",
      title: "Laboratorio Metalúrgico",
      summary: "Simuladores interactivos de flotación y diagramas Eh-pH.",
      category: "Simulación",
      year: "2026",
      tags: ["Flotación", "Eh-pH"],
      repoUrl: "https://github.com/PablesStayla/repo",
    };

    const app = buildProjectStructuredData(base, true, SITE);
    const work = buildProjectStructuredData(base, false, SITE);

    expect(app["@graph"][0]).toMatchObject({
      "@type": "SoftwareApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      author: { "@id": `${SITE}/#person` },
    });
    expect(work["@graph"][0]).toMatchObject({
      "@type": "CreativeWork",
      genre: "Simulación",
      codeRepository: base.repoUrl,
    });
  });

  it("genera BreadcrumbList, CollectionPage con ItemList y ProfilePage", () => {
    const crumbs = buildBreadcrumbJsonLd(
      [
        { name: "Inicio", path: "/" },
        { name: "Proyectos", path: "/proyectos" },
      ],
      SITE,
    );
    expect(crumbs.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Inicio", item: SITE },
      { "@type": "ListItem", position: 2, name: "Proyectos", item: `${SITE}/proyectos` },
    ]);

    const collection = buildCollectionJsonLd(
      {
        path: "/proyectos",
        name: "Proyectos",
        description: "Catálogo técnico.",
        items: [{ name: "Demo", path: "/proyectos/demo" }],
      },
      [
        { name: "Inicio", path: "/" },
        { name: "Proyectos", path: "/proyectos" },
      ],
      SITE,
    );
    expect(collection["@graph"][0]).toMatchObject({
      "@type": "CollectionPage",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: 1,
      },
    });

    const profile = buildProfilePageJsonLd(
      { name: "Pablo Garrido", title: "Ingeniero", tagline: "CV" },
      SITE,
    );
    expect(profile["@graph"][0]).toMatchObject({
      "@type": "ProfilePage",
      mainEntity: { "@id": `${SITE}/#person` },
    });
  });
});
