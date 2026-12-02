import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEventQueue, type DeferredFetch } from "./event-queue";
import type { AnalyticsEvent } from "./shared";

const context = { sessionId: "s-1", source: "directo", campaign: "" };

const evento = (id: string): AnalyticsEvent =>
  ({ id, name: "pageview", path: "/", pageId: "p" }) as unknown as AnalyticsEvent;

const idsDe = (payload: string): string[] =>
  (JSON.parse(payload).events as AnalyticsEvent[]).map((e) => e.id);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("createEventQueue sin fetchLater", () => {
  it("envía el lote tras el retardo con la sesión y atribución", () => {
    const send = vi.fn();
    const queue = createEventQueue({ context, send });
    queue.add(evento("a"));
    queue.add(evento("b"));
    expect(send).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);

    expect(send).toHaveBeenCalledTimes(1);
    const body = JSON.parse(send.mock.calls[0][0]);
    expect(body).toMatchObject({ sessionId: "s-1", source: "directo", campaign: "" });
    expect(idsDe(send.mock.calls[0][0])).toEqual(["a", "b"]);
  });

  it("reprograma el temporizador con cada evento y no reenvía lo ya enviado", () => {
    const send = vi.fn();
    const queue = createEventQueue({ context, send });
    queue.add(evento("a"));
    vi.advanceTimersByTime(1500);
    queue.add(evento("b"));
    vi.advanceTimersByTime(1500);
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(send).toHaveBeenCalledTimes(1);

    queue.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("vacía la cola al llegar al máximo antes de agregar el siguiente", () => {
    const send = vi.fn();
    const queue = createEventQueue({ context, send, maxEvents: 2 });
    queue.add(evento("a"));
    queue.add(evento("b"));
    queue.add(evento("c"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(idsDe(send.mock.calls[0][0])).toEqual(["a", "b"]);
    queue.flush();
    expect(idsDe(send.mock.calls[1][0])).toEqual(["c"]);
  });

  it("flush sin eventos no envía y get devuelve el evento en cola", () => {
    const send = vi.fn();
    const queue = createEventQueue({ context, send });
    queue.flush();
    expect(send).not.toHaveBeenCalled();
    queue.add(evento("a"));
    expect(queue.get("a")?.id).toBe("a");
    expect(queue.get("z")).toBeUndefined();
  });
});

describe("createEventQueue con fetchLater", () => {
  it("difiere el envío al navegador con el cuerpo actual y cancela el anterior", () => {
    const send = vi.fn();
    const señales: AbortSignal[] = [];
    const fetchLater: DeferredFetch = vi.fn((_url, init) => {
      señales.push(init.signal as AbortSignal);
      return { activated: false };
    });
    const queue = createEventQueue({ context, fetchLater, send });

    queue.add(evento("a"));
    queue.add(evento("b"));

    expect(fetchLater).toHaveBeenCalledTimes(2);
    expect(señales[0].aborted).toBe(true);
    expect(señales[1].aborted).toBe(false);
    const init = vi.mocked(fetchLater).mock.calls[1][1];
    expect(init.activateAfter).toBe(2000);
    expect(idsDe(init.body as string)).toEqual(["a", "b"]);

    vi.advanceTimersByTime(5000);
    expect(send).not.toHaveBeenCalled();
  });

  it("descarta lo ya activado por el navegador para no duplicarlo", () => {
    const send = vi.fn();
    const estado = { activated: false };
    const fetchLater: DeferredFetch = () => estado;
    const queue = createEventQueue({ context, fetchLater, send });

    queue.add(evento("a"));
    estado.activated = true;
    queue.add(evento("b"));
    queue.flush();

    expect(send).not.toHaveBeenCalled();
  });

  it("si fetchLater falla usa el temporizador con envío normal", () => {
    const send = vi.fn();
    const fetchLater: DeferredFetch = () => {
      throw new Error("cuota agotada");
    };
    const queue = createEventQueue({ context, fetchLater, send });
    queue.add(evento("a"));
    vi.advanceTimersByTime(2000);
    expect(idsDe(send.mock.calls[0][0])).toEqual(["a"]);
  });
});

describe("envío por defecto", () => {
  it("usa fetch con keepalive y tolera un fallo de red", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const queue = createEventQueue({ context });
    queue.add(evento("a"));
    queue.flush();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/analytics",
      expect.objectContaining({ method: "POST", keepalive: true }),
    );
    await Promise.resolve();
    vi.unstubAllGlobals();
  });
});
