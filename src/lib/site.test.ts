import { describe, expect, it } from "vitest";
import {
  buildPageMetadata,
  pageOpenGraph,
  pageTwitter,
  ROBOTS_DISALLOW_PATHS,
  siteVerification,
  trimMetaDescription,
} from "./site";

describe("pageOpenGraph", () => {
  it("usa la ruta, el título y la descripción de la página (no los de la portada)", () => {
    expect(pageOpenGraph("/cv", "CV", "Experiencia y formación.")).toEqual({
      type: "website",
      locale: "es_CL",
      siteName: "Pablo Garrido",
      url: "/cv",
      title: "CV — Pablo Garrido",
      description: "Experiencia y formación.",
    });
  });

  it("no fija imágenes: las aporta opengraph-image.tsx", () => {
    expect(pageOpenGraph("/cursos/x", "X", "Y")).not.toHaveProperty("images");
  });
});

describe("trimMetaDescription, buildPageMetadata y ROBOTS_DISALLOW_PATHS", () => {
  it("recorta descripciones largas en límite de palabra sin superar 160 caracteres", () => {
    const long =
      "Procesos, simulación CFD y analítica de datos aplicada a minería y metalurgia. Transformo evidencia experimental y modelos numéricos en decisiones técnicas trazables.";
    const trimmed = trimMetaDescription(long, 158);
    expect(trimmed.length).toBeLessThanOrEqual(158);
    expect(trimmed.endsWith("…")).toBe(true);
    expect(trimmed.includes("  ")).toBe(false);
  });

  it("genera Open Graph, Twitter summary_large_image y alternates consistentes", () => {
    const meta = buildPageMetadata({
      path: "/en",
      title: "Metallurgical Engineer",
      absoluteTitle: "Pablo Garrido — Metallurgical Engineer",
      description: "Processes, CFD simulation and data analytics for mining and metallurgy.",
      locale: "en_US",
      alternateLocale: ["es_CL"],
      languages: { "es-CL": "/", en: "/en", "x-default": "/" },
    });

    expect(meta.title).toEqual({ absolute: "Pablo Garrido — Metallurgical Engineer" });
    expect(meta.alternates).toEqual({
      canonical: "/en",
      languages: { "es-CL": "/", en: "/en", "x-default": "/" },
    });
    expect(meta.openGraph).toMatchObject({
      type: "website",
      locale: "en_US",
      alternateLocale: ["es_CL"],
      siteName: "Pablo Garrido",
      url: "/en",
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    });
    expect(meta.twitter).toEqual({
      ...pageTwitter(
        "Metallurgical Engineer",
        "Processes, CFD simulation and data analytics for mining and metallurgy.",
      ),
      images: ["/opengraph-image"],
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });

    const withRouteOg = buildPageMetadata({
      path: "/proyectos/demo",
      title: "Demo",
      description: "Descripción.",
      hasRouteOgImage: true,
    });
    expect(withRouteOg.openGraph).not.toHaveProperty("images");
    expect(withRouteOg.twitter).not.toHaveProperty("images");
  });

  it("bloquea en robots las rutas administrativas, APIs, túnel y flujo de compra", () => {
    expect(ROBOTS_DISALLOW_PATHS).toEqual(
      expect.arrayContaining(["/admin", "/api/", "/monitoring", "/carrito", "/cursos/gracias"]),
    );
  });
});

describe("siteVerification", () => {
  const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde";

  it("emite el token de Google si tiene formato válido", () => {
    expect(siteVerification(token)).toEqual({ google: token });
    expect(
      siteVerification(`  ${token}
`),
    ).toEqual({ google: token });
  });

  it("no emite nada sin variable o con valores inválidos", () => {
    expect(siteVerification(undefined)).toBeUndefined();
    expect(siteVerification("")).toBeUndefined();
    expect(siteVerification("corto")).toBeUndefined();
    expect(siteVerification('"><script>alert(1)</script>')).toBeUndefined();
    expect(siteVerification(`content="${token}"`)).toBeUndefined();
  });
});
