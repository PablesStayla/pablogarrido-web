import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeScrollOffset,
  computeScrollTop,
  consumePendingHashNavigation,
  headerHeightFrom,
  measureStickyHeaderHeight,
  normalizePathname,
  parseInternalNavigation,
  preferredScrollBehavior,
  queuePendingHashNavigation,
  scrollToElementId,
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

describe("headerHeightFrom", () => {
  it("suma barra y borde inferior redondeando hacia arriba", () => {
    expect(headerHeightFrom(64.2, 1)).toBe(66);
  });

  it("ignora un borde no numérico", () => {
    expect(headerHeightFrom(64, Number.NaN)).toBe(64);
  });

  it("usa el alto por defecto sin medida válida", () => {
    expect(headerHeightFrom(0, 1)).toBe(73);
    expect(headerHeightFrom(Number.NaN, 1)).toBe(73);
  });
});

describe("medición y desplazamiento con DOM simulado", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const rect = (height: number, top = 0) => ({ getBoundingClientRect: () => ({ height, top }) });

  function stubDom({ topBar = 60, header = 90, border = "1px", target = rect(0, 500) } = {}) {
    const headerEl = { ...rect(header), firstElementChild: topBar ? rect(topBar) : null };
    const scrollTo = vi.fn();
    const pushState = vi.fn();
    vi.stubGlobal("document", {
      querySelector: () => headerEl,
      getElementById: (id: string) => (id === "contacto" ? target : null),
      documentElement: { style: { setProperty: vi.fn() } },
    });
    vi.stubGlobal("window", {
      getComputedStyle: () => ({ borderBottomWidth: border }),
      matchMedia: () => ({ matches: false }),
      location: { hash: "", pathname: "/", search: "" },
      history: { pushState },
      scrollY: 100,
      scrollTo,
    });
    return { scrollTo, pushState };
  }

  it("mide la barra superior más su borde", () => {
    stubDom({ topBar: 60, border: "1px" });
    expect(measureStickyHeaderHeight()).toBe(61);
  });

  it("usa el encabezado entero si no hay barra superior", () => {
    stubDom({ topBar: 0, header: 90, border: "" });
    expect(measureStickyHeaderHeight()).toBe(90);
  });

  it("desplaza al elemento descontando encabezado y respiro, y actualiza el hash", () => {
    const { scrollTo, pushState } = stubDom();
    expect(scrollToElementId("contacto", { updateHash: true })).toBe(true);
    // 100 (scrollY) + 500 (top) − (61 encabezado + 20 respiro) = 519
    expect(scrollTo).toHaveBeenCalledWith({ top: 519, behavior: "smooth" });
    expect(pushState).toHaveBeenCalledWith(null, "", "/#contacto");
  });

  it("devuelve false si el destino no existe o no hay navegador", () => {
    stubDom();
    expect(scrollToElementId("no-existe")).toBe(false);
    vi.unstubAllGlobals();
    expect(scrollToElementId("contacto")).toBe(false);
  });
});
