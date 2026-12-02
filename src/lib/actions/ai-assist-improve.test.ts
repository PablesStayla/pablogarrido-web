import { afterEach, describe, expect, it, vi } from "vitest";

const requireAdminSessionMock = vi.fn();
const improveTextMock = vi.fn();
const auditMock = vi.fn();

vi.mock("@/lib/admin-session", () => ({ requireAdminSession: () => requireAdminSessionMock() }));
vi.mock("@/lib/assistant/admin-ai", () => ({
  MAX_FIELD_CHARS: 4000,
  MAX_QUESTION_CHARS: 500,
  improveText: (...args: unknown[]) => improveTextMock(...args),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/data", () => ({}));
vi.mock("@/db", () => ({ getDb: async () => ({}) }));

import { improveFieldAction } from "./ai-assist";

describe("actions/ai-assist: mejora de campo", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("rechaza entradas inválidas sin llamar a la IA", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    expect(await improveFieldAction({ label: "", value: "x" })).toEqual({
      ok: false,
      error: "empty",
    });
    expect(await improveFieldAction({ label: "Resumen", value: "x".repeat(4001) })).toEqual({
      ok: false,
      error: "empty",
    });
    expect(improveTextMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("audita solo el nombre del campo, nunca el contenido", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    improveTextMock.mockResolvedValueOnce({ ok: true, text: "Mejor" });
    expect(await improveFieldAction({ label: " Resumen ", value: "secreto" })).toEqual({
      ok: true,
      text: "Mejor",
    });
    expect(improveTextMock).toHaveBeenCalledWith("Resumen", "secreto");
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.field_improve", detail: "Resumen" }),
    );

    improveTextMock.mockResolvedValueOnce({ ok: false, error: "failed" });
    await improveFieldAction({ label: "Resumen", value: "secreto" });
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.field_improve_error" }),
    );
    expect(JSON.stringify(auditMock.mock.calls)).not.toContain("secreto");
  });
});
