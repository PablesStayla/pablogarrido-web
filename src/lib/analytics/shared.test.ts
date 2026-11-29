import { describe, expect, it } from "vitest";
import {
  channelOf,
  cleanCampaign,
  isLocalHostname,
  isTrackablePublicPath,
  PUBLIC_PATHS,
  safeLabel,
} from "./shared";

describe("Analítica: allowlist estricta de rutas públicas", () => {
  it("incluye los casos demostrativos, cursos y páginas profesionales", () => {
    expect(PUBLIC_PATHS).toContain("/casos/analitica-industrial");
    expect(PUBLIC_PATHS).toContain("/indicadores-mineros");
    expect(PUBLIC_PATHS).toContain("/cv");
    expect(PUBLIC_PATHS).toContain("/cursos");
    expect(PUBLIC_PATHS).toContain("/carrito");
    expect(PUBLIC_PATHS).toContain("/privacidad");
    expect(PUBLIC_PATHS).toContain("/laboratorio");
  });

  it("permite fichas públicas por slug y rechaza rutas privadas o de retorno de compra", () => {
    expect(isTrackablePublicPath("/")).toBe(true);
    expect(isTrackablePublicPath("/cursos")).toBe(true);
    expect(isTrackablePublicPath("/proyectos/simulacion-metalurgica-flotacion-pourbaix")).toBe(
      true,
    );
    expect(isTrackablePublicPath("/cursos/cfd-openfoam-mineria")).toBe(true);
    expect(isTrackablePublicPath("/cursos/gracias")).toBe(false);
    expect(isTrackablePublicPath("/admin/ventas")).toBe(false);
    expect(isTrackablePublicPath("/api/analytics")).toBe(false);
    expect(isTrackablePublicPath("/proyectos/slug/con/subruta")).toBe(false);
    expect(isTrackablePublicPath("/proyectos/correo@ejemplo.cl")).toBe(false);
    expect(isTrackablePublicPath(`/proyectos/${"a".repeat(120)}`)).toBe(false);
  });

  it("no incluye rutas privadas ni duplicados", () => {
    expect(new Set(PUBLIC_PATHS).size).toBe(PUBLIC_PATHS.length);
    expect(PUBLIC_PATHS.some((path) => path.startsWith("/admin"))).toBe(false);
    expect(PUBLIC_PATHS.some((path) => path.startsWith("/api"))).toBe(false);
  });

  it("solo permite etiquetas conocidas o IDs no identificables", () => {
    expect(safeLabel("laboratorio")).toBe(true);
    expect(safeLabel("ingenieria-y-datos")).toBe(true);
    expect(safeLabel("project-123")).toBe(true);
    expect(safeLabel("correo@example.com")).toBe(false);
    expect(safeLabel("project-123-too-long")).toBe(false);
  });

  it("descarta campañas que puedan contener datos personales", () => {
    expect(cleanCampaign("evento-2026")).toBe("evento-2026");
    expect(cleanCampaign("contacto@ejemplo.cl")).toBe("");
    expect(cleanCampaign("utm valor libre")).toBe("");
  });

  it("reconoce hosts locales para no contabilizar visitas de desarrollo", () => {
    expect(isLocalHostname("localhost")).toBe(true);
    expect(isLocalHostname("127.0.0.1")).toBe(true);
    expect(isLocalHostname("192.168.1.3")).toBe(true);
    expect(isLocalHostname("ejemplo.cl")).toBe(false);
  });
});

describe("channelOf: procedencia agrupada en canales", () => {
  it("agrupa directos y vacío en Directo", () => {
    expect(channelOf("")).toBe("Directo");
    expect(channelOf("Directo")).toBe("Directo");
  });
  it("reconoce buscadores por dominio", () => {
    expect(channelOf("google.cl")).toBe("Buscadores");
    expect(channelOf("www.google.com")).toBe("Buscadores");
    expect(channelOf("duckduckgo.com")).toBe("Buscadores");
    expect(channelOf("bing.com")).toBe("Buscadores");
  });
  it("LinkedIn es canal propio (tráfico de reclutadores)", () => {
    expect(channelOf("linkedin.com")).toBe("LinkedIn");
    expect(channelOf("www.linkedin.com")).toBe("LinkedIn");
    expect(channelOf("LinkedIn")).toBe("LinkedIn");
  });
  it("otras redes sociales", () => {
    expect(channelOf("github.com")).toBe("Redes sociales");
    expect(channelOf("x.com")).toBe("Redes sociales");
    expect(channelOf("t.co")).toBe("Redes sociales");
    expect(channelOf("mastodon.social")).toBe("Redes sociales");
  });
  it("cualquier otro host externo es Referido", () => {
    expect(channelOf("blog.ejemplo.cl")).toBe("Referido");
    expect(channelOf("uc.cl")).toBe("Referido");
  });
});
