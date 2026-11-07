import { describe, expect, it } from "vitest";
import { cleanCampaign, isLocalHostname, PUBLIC_PATHS, safeLabel } from "./shared";

describe("Analítica: allowlist estricta de rutas públicas", () => {
  it("incluye los casos demostrativos y páginas profesionales", () => {
    expect(PUBLIC_PATHS).toContain("/casos/analitica-industrial");
    expect(PUBLIC_PATHS).toContain("/indicadores-mineros");
    expect(PUBLIC_PATHS).toContain("/cv");
    expect(PUBLIC_PATHS).toContain("/laboratorio");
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
