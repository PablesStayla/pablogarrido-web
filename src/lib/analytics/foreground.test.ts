import { describe, expect, it } from "vitest";
import { computeForegroundSeconds, createForegroundClock, createScrollDepth } from "./foreground";

const entrada = (name: string, startTime: number) => ({ name, startTime }) as PerformanceEntry;

describe("computeForegroundSeconds", () => {
  it("suma los tramos visibles de la API nativa recortando al inicio de la página", () => {
    const entries = [entrada("visible", 0), entrada("hidden", 10_000), entrada("visible", 20_000)];
    // start=2000 recorta el primer tramo (2000–10000 = 8 s); el último llega a now=25000 (5 s).
    expect(
      computeForegroundSeconds({
        entries,
        start: 2000,
        seconds: 0,
        visibleSince: null,
        now: 25_000,
      }),
    ).toBe(13);
  });

  it("acota a 3600 segundos", () => {
    expect(
      computeForegroundSeconds({
        entries: [entrada("visible", 0)],
        start: 0,
        seconds: 0,
        visibleSince: null,
        now: 99_999_999,
      }),
    ).toBe(3600);
    expect(
      computeForegroundSeconds({
        entries: [],
        start: 0,
        seconds: 99_999,
        visibleSince: null,
        now: 0,
      }),
    ).toBe(3600);
  });

  it("sin API nativa suma lo acumulado más el tramo visible en curso", () => {
    expect(
      computeForegroundSeconds({
        entries: [],
        start: 0,
        seconds: 4,
        visibleSince: 1000,
        now: 3500,
      }),
    ).toBe(6);
    expect(
      computeForegroundSeconds({
        entries: [],
        start: 0,
        seconds: 4.9,
        visibleSince: null,
        now: 9999,
      }),
    ).toBe(4);
  });
});

describe("createForegroundClock", () => {
  function reloj(visible: boolean) {
    let ahora = 1000;
    const clock = createForegroundClock({ visible, now: () => ahora, entries: () => [] });
    return { clock, avanzar: (ms: number) => (ahora += ms) };
  }

  it("acumula solo mientras la pestaña está visible", () => {
    const { clock, avanzar } = reloj(true);
    avanzar(3000);
    clock.hide();
    avanzar(10_000);
    expect(clock.read()).toBe(3);
    clock.show();
    avanzar(2000);
    expect(clock.read()).toBe(5);
  });

  it("no acumula si la página nace oculta y ocultar dos veces es inocuo", () => {
    const { clock, avanzar } = reloj(false);
    avanzar(5000);
    clock.hide();
    expect(clock.read()).toBe(0);
  });
});

describe("createScrollDepth", () => {
  it("conserva el máximo y lo limita a 100", () => {
    const depth = createScrollDepth();
    expect(depth.value()).toBe(0);
    depth.update(0, 500, 2000);
    expect(depth.value()).toBe(25);
    depth.update(0, 100, 2000);
    expect(depth.value()).toBe(25);
    depth.update(5000, 800, 2000);
    expect(depth.value()).toBe(100);
  });
});
