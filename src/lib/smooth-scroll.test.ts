import { describe, expect, it } from "vitest";
import {
  computeScrollOffset,
  computeScrollTop,
  consumePendingHashNavigation,
  normalizePathname,
  parseInternalNavigation,
  preferredScrollBehavior,
  queuePendingHashNavigation,
} from "@/lib/smooth-scroll";

describe("smooth-scroll", () => {
  it("normaliza rutas con barras finales sin alterar la raíz", () => {
    expect(normalizePathname("/")).toBe("/");
    expect(normalizePathname("/proyectos/")).toBe("/proyectos");
    expect(normalizePathname("/en/")).toBe("/en");
  });

  it("detecta enlaces de ancla (#sobre-mi, #proyectos, #contacto) en la misma página y entre páginas", () => {
    expect(parseInternalNavigation("/#sobre-mi", "/")).toEqual({
      isExternal: false,
      targetPathname: "/",
      hashId: "sobre-mi",
      isSamePage: true,
    });

    expect(parseInternalNavigation("/#proyectos", "/")).toEqual({
      isExternal: false,
      targetPathname: "/",
      hashId: "proyectos",
      isSamePage: true,
    });

    expect(parseInternalNavigation("/#sobre-mi", "/cv")).toEqual({
      isExternal: false,
      targetPathname: "/",
      hashId: "sobre-mi",
      isSamePage: false,
    });

    expect(parseInternalNavigation("#contacto", "/")).toEqual({
      isExternal: false,
      targetPathname: "/",
      hashId: "contacto",
      isSamePage: true,
    });

    expect(parseInternalNavigation("/en#contacto", "/en")).toEqual({
      isExternal: false,
      targetPathname: "/en",
      hashId: "contacto",
      isSamePage: true,
    });

    expect(parseInternalNavigation("#demo", "/proyectos/analitica-procesos-industriales")).toEqual({
      isExternal: false,
      targetPathname: "/proyectos/analitica-procesos-industriales",
      hashId: "demo",
      isSamePage: true,
    });
  });

  it("identifica enlaces externos o esquemas especiales sin interceptarlos", () => {
    expect(parseInternalNavigation("https://github.com/PablesStayla", "/").isExternal).toBe(true);
    expect(parseInternalNavigation("mailto:test@example.com", "/").isExternal).toBe(true);
    expect(parseInternalNavigation("//cdn.example.com/file.pdf", "/").isExternal).toBe(true);
  });

  it("calcula el margen de encabezado y el desplazamiento sin valores negativos en escritorio y móvil", () => {
    expect(computeScrollOffset(73, 20)).toBe(93);
    expect(computeScrollOffset(105, 20)).toBe(125);
    expect(computeScrollTop(600, 120, 73, 20)).toBe(627);
    expect(computeScrollTop(600, 120, 105, 20)).toBe(595);
    expect(computeScrollTop(40, 0, 105, 20)).toBe(0);
  });

  it("encola y consume destinos #hash pendientes solo para la ruta correspondiente", () => {
    queuePendingHashNavigation("/", "sobre-mi");
    expect(consumePendingHashNavigation("/")).toBe("sobre-mi");
    expect(consumePendingHashNavigation("/")).toBeNull();

    queuePendingHashNavigation("/", "proyectos");
    expect(consumePendingHashNavigation("/cv")).toBeNull();
  });

  it("respeta prefers-reduced-motion al elegir el comportamiento de scroll", () => {
    expect(preferredScrollBehavior(false)).toBe("smooth");
    expect(preferredScrollBehavior(true)).toBe("auto");
  });
});
