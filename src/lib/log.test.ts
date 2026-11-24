import { afterEach, describe, expect, it, vi } from "vitest";
import { quiet } from "./log";

describe("quiet", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv("NODE_ENV", originalEnv ?? "test");
  });

  it("usa console.warn fuera de producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});

    quiet(new Error("fallo de red"), "correo");

    expect(warn).toHaveBeenCalledWith("[pegm] correo: fallo de red");
    expect(err).not.toHaveBeenCalled();
  });

  it("usa console.error en producción incluso con errores no-Error", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});

    quiet("timeout", "webhook");

    expect(err).toHaveBeenCalledWith("[pegm] webhook: timeout");
    expect(warn).not.toHaveBeenCalled();
  });
});
