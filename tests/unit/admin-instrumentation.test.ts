import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DSN = "https://abc123@o1.ingest.sentry.io/42";
const captureRequestError = vi.fn();
const init = vi.fn();

// @sentry/nextjs solo resuelve desde apps/admin: se mockea con la ruta resuelta allí.
const adminRequire = createRequire(
  path.resolve(import.meta.dirname, "../../apps/admin/package.json"),
);
const sentryPath = adminRequire.resolve("@sentry/nextjs");

async function loadInstrumentation() {
  return import("../../apps/admin/src/instrumentation");
}

describe("admin instrumentation (Sentry solo servidor)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock(sentryPath, () => ({ captureRequestError, init }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("loguea JSON estructurado y no llama a Sentry sin DSN", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { onRequestError } = await loadInstrumentation();
    await onRequestError(
      new Error("boom"),
      { method: "POST", path: "/admin" },
      { routePath: "/x" },
    );
    expect(JSON.parse(String(spy.mock.calls[0][0]))).toMatchObject({
      msg: "server request error",
      err: "boom",
      method: "POST",
      route: "/x",
    });
    expect(captureRequestError).not.toHaveBeenCalled();
  });

  it("reporta a Sentry con cabeceras vacías cuando hay DSN válido", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { onRequestError } = await loadInstrumentation();
    const error = new Error("fallo");
    await onRequestError(error, { path: "/admin/x" });
    expect(captureRequestError).toHaveBeenCalledWith(
      error,
      { path: "/admin/x", method: "GET", headers: {} },
      { routerKind: "App Router", routePath: "", routeType: "render" },
    );
  });

  it("acepta errores que no son Error", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { onRequestError } = await loadInstrumentation();
    await onRequestError("texto");
    expect(JSON.parse(String(spy.mock.calls[0][0])).err).toBe("texto");
  });

  it("register solo inicializa Sentry en nodejs con DSN válido", async () => {
    const { register } = await loadInstrumentation();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(init).not.toHaveBeenCalled();

    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(init).not.toHaveBeenCalled();

    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ dsn: DSN }));
  });
});
