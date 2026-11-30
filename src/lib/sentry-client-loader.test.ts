import { describe, expect, it, vi } from "vitest";
import {
  captureClientException,
  createSentryClientLoader,
  errorFromEvent,
  type LoaderWindow,
  type SentryClientApi,
  setActiveSentryLoader,
} from "@/lib/sentry-client-loader";

type Listener = (event: unknown) => void;

function fakeWindow(readyState: string, withIdle = true) {
  const listeners = new Map<string, Set<Listener>>();
  const idle: Array<() => void> = [];
  const timers: Array<() => void> = [];
  const win: LoaderWindow = {
    addEventListener: (type, listener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    setTimeout: (callback) => {
      timers.push(callback);
      return timers.length;
    },
    document: { readyState },
  };
  if (withIdle) {
    win.requestIdleCallback = (callback) => {
      idle.push(callback);
      return idle.length;
    };
  }
  const emit = (type: string, event: unknown) => {
    for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
  };
  const count = (type: string) => listeners.get(type)?.size ?? 0;
  return { win, emit, count, idle, timers };
}

function fakeSdk() {
  return {
    init: vi.fn<SentryClientApi["init"]>(),
    captureException: vi.fn<SentryClientApi["captureException"]>(),
    captureRouterTransitionStart: vi.fn<SentryClientApi["captureRouterTransitionStart"]>(),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("errorFromEvent", () => {
  it("extrae error, motivo de rechazo o mensaje", () => {
    const boom = new Error("boom");
    expect(errorFromEvent({ error: boom, message: "x" })).toBe(boom);
    expect(errorFromEvent({ reason: "rechazo" })).toBe("rechazo");
    expect(errorFromEvent({ message: "solo mensaje" })).toBe("solo mensaje");
    expect(errorFromEvent("crudo")).toBe("crudo");
    expect(errorFromEvent(null)).toBeNull();
  });
});

describe("createSentryClientLoader", () => {
  it("no descarga el SDK hasta el evento load y el tiempo ocioso", async () => {
    const { win, emit, idle } = fakeWindow("loading");
    const sdk = fakeSdk();
    const importSentry = vi.fn(async () => sdk);
    createSentryClientLoader({ win, importSentry, initOptions: { dsn: "x" } });

    expect(importSentry).not.toHaveBeenCalled();
    emit("load", {});
    expect(importSentry).not.toHaveBeenCalled();
    expect(idle).toHaveLength(1);
    idle[0]();
    await flush();
    expect(importSentry).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith({ dsn: "x" });
  });

  it("programa la carga de inmediato si la página ya terminó de cargar", async () => {
    const { win, idle } = fakeWindow("complete");
    const sdk = fakeSdk();
    createSentryClientLoader({ win, importSentry: async () => sdk, initOptions: {} });
    expect(idle).toHaveLength(1);
    idle[0]();
    await flush();
    expect(sdk.init).toHaveBeenCalledTimes(1);
  });

  it("usa setTimeout si el navegador no tiene requestIdleCallback", async () => {
    const { win, timers } = fakeWindow("complete", false);
    const sdk = fakeSdk();
    createSentryClientLoader({ win, importSentry: async () => sdk, initOptions: {} });
    expect(timers).toHaveLength(1);
    timers[0]();
    await flush();
    expect(sdk.init).toHaveBeenCalledTimes(1);
  });

  it("reenvía los errores tempranos (acotados) y suelta sus manejadores", async () => {
    const { win, emit, count, idle } = fakeWindow("complete");
    const sdk = fakeSdk();
    createSentryClientLoader({
      win,
      importSentry: async () => sdk,
      initOptions: {},
      maxBufferedErrors: 2,
    });
    const first = new Error("uno");
    emit("error", { error: first });
    emit("unhandledrejection", { reason: "dos" });
    emit("error", { error: new Error("tres, fuera del tope") });
    expect(count("error")).toBe(1);

    idle[0]();
    await flush();
    expect(sdk.captureException.mock.calls).toEqual([
      [first, undefined],
      ["dos", undefined],
    ]);
    expect(count("error")).toBe(0);
    expect(count("unhandledrejection")).toBe(0);
  });

  it("solo traza navegaciones una vez inicializado el SDK", async () => {
    const { win, idle } = fakeWindow("complete");
    const sdk = fakeSdk();
    const loader = createSentryClientLoader({
      win,
      importSentry: async () => sdk,
      initOptions: {},
    });
    loader.onRouterTransitionStart("/antes", "push");
    expect(sdk.captureRouterTransitionStart).not.toHaveBeenCalled();
    idle[0]();
    await flush();
    loader.onRouterTransitionStart("/proyectos", "push");
    expect(sdk.captureRouterTransitionStart).toHaveBeenCalledWith("/proyectos", "push");
  });

  it("si la descarga falla, el sitio sigue sin monitoreo y sin manejadores colgando", async () => {
    const { win, emit, count, idle } = fakeWindow("complete");
    const loader = createSentryClientLoader({
      win,
      importSentry: () => Promise.reject(new Error("bloqueado")),
      initOptions: {},
    });
    emit("error", { error: new Error("x") });
    idle[0]();
    await flush();
    expect(count("error")).toBe(0);
    expect(count("unhandledrejection")).toBe(0);
    expect(() => loader.onRouterTransitionStart("/", "push")).not.toThrow();
  });
});

describe("captureException del cargador", () => {
  it("encola con su contexto antes de inicializar y reporta directo después", async () => {
    const { win, idle } = fakeWindow("complete");
    const sdk = fakeSdk();
    const loader = createSentryClientLoader({
      win,
      importSentry: async () => sdk,
      initOptions: {},
    });
    const early = new Error("frontera temprana");
    loader.captureException(early, { tags: { boundary: "site" } });
    expect(sdk.captureException).not.toHaveBeenCalled();

    idle[0]();
    await flush();
    expect(sdk.captureException).toHaveBeenCalledWith(early, { tags: { boundary: "site" } });

    const late = new Error("tardío");
    loader.captureException(late, { tags: { boundary: "global" } });
    expect(sdk.captureException).toHaveBeenLastCalledWith(late, { tags: { boundary: "global" } });
  });

  it("tras un fallo de descarga deja de acumular errores", async () => {
    const { win, idle } = fakeWindow("complete");
    const loader = createSentryClientLoader({
      win,
      importSentry: () => Promise.reject(new Error("bloqueado")),
      initOptions: {},
      maxBufferedErrors: 1,
    });
    idle[0]();
    await flush();
    expect(() => loader.captureException(new Error("después del fallo"))).not.toThrow();
  });
});

describe("captureClientException", () => {
  it("sin cargador activo (sin DSN) no hace nada; con cargador, delega", () => {
    setActiveSentryLoader(null);
    expect(() => captureClientException(new Error("sin DSN"))).not.toThrow();

    const captureException = vi.fn();
    setActiveSentryLoader({ captureException, onRouterTransitionStart: vi.fn() });
    const error = new Error("con DSN");
    captureClientException(error, { tags: { boundary: "site" } });
    expect(captureException).toHaveBeenCalledWith(error, { tags: { boundary: "site" } });
    setActiveSentryLoader(null);
  });
});
