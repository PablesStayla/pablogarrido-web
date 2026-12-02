import { afterEach, describe, expect, it, vi } from "vitest";

const requireAdminSessionMock = vi.fn();
const assistMessageMock = vi.fn();
const auditMock = vi.fn();
const selectResult: { rows: Array<{ body: string }> } = { rows: [] };

vi.mock("@/lib/admin-session", () => ({ requireAdminSession: () => requireAdminSessionMock() }));
vi.mock("@/lib/assistant/admin-ai", () => ({
  assistMessage: (...args: unknown[]) => assistMessageMock(...args),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/db", () => ({
  getDb: async () => ({
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => selectResult.rows }) }),
    }),
  }),
}));

import { assistMessageAction } from "./ai-assist";

describe("actions/ai-assist", () => {
  afterEach(() => {
    vi.resetAllMocks();
    selectResult.rows = [];
  });

  it("rechaza ids inválidos y mensajes inexistentes sin llamar a la IA", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    expect(await assistMessageAction(-1)).toEqual({ ok: false, error: "invalid" });
    expect(await assistMessageAction(7)).toEqual({ ok: false, error: "invalid" });
    expect(assistMessageMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("audita sin contenido el resultado, exitoso o fallido", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    selectResult.rows = [{ body: "Quiero cotizar" }];

    assistMessageMock.mockResolvedValueOnce({ ok: true, summary: "s", draftReply: "d" });
    expect(await assistMessageAction(7)).toEqual({ ok: true, summary: "s", draftReply: "d" });
    expect(assistMessageMock).toHaveBeenCalledWith("Quiero cotizar");
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.message_assist", detail: "#7" }),
    );

    assistMessageMock.mockResolvedValueOnce({ ok: false, error: "failed" });
    await assistMessageAction(7);
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.message_assist_error" }),
    );
    expect(JSON.stringify(auditMock.mock.calls)).not.toContain("cotizar");
  });
});
