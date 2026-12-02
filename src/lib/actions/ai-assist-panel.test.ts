import { afterEach, describe, expect, it, vi } from "vitest";

const requireAdminSessionMock = vi.fn();
const askPanelMock = vi.fn();
const auditMock = vi.fn();

vi.mock("@/lib/admin-session", () => ({ requireAdminSession: () => requireAdminSessionMock() }));
vi.mock("@/lib/assistant/admin-ai", () => ({
  MAX_FIELD_CHARS: 4000,
  MAX_QUESTION_CHARS: 500,
  askPanel: (...args: unknown[]) => askPanelMock(...args),
}));
vi.mock("@/lib/data", () => ({
  adminAuditLog: async () => ({
    rows: Array.from({ length: 20 }, (_, i) => ({
      action: `acción ${i}`,
      entity: "proyecto",
      detail: "DETALLE SECRETO",
      userEmail: "admin@pegm.cl",
      createdAt: new Date("2026-12-02T10:00:00Z"),
    })),
  }),
  adminDashboardStats: async () => ({ unreadMessages: 3, messages: 10 }),
  adminDraftCounts: async () => ({ projects: 1, courses: 2, templates: 3 }),
  adminPendingSuggestionCount: async () => 4,
  adminTrashCount: async () => 5,
  adminPurchaseStats: async () => ({ approved: 2, pending: 1, revenueClp: 9, monthRevenueClp: 5 }),
  adminSeoAuditReport: async () => ({ score: 80, summary: { critical: 1, warning: 0 } }),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/db", () => ({ getDb: async () => ({}) }));

import { askPanelAction } from "./ai-assist";

describe("actions/ai-assist: pregunta sobre el panel", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("rechaza preguntas vacías o demasiado largas sin llamar a la IA", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    expect(await askPanelAction("   ")).toEqual({ ok: false, error: "empty" });
    expect(await askPanelAction("x".repeat(501))).toEqual({ ok: false, error: "empty" });
    expect(askPanelMock).not.toHaveBeenCalled();
  });

  it("entrega solo acción, entidad y fecha (15 filas) y audita sin la pregunta", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    askPanelMock.mockResolvedValueOnce({ ok: true, text: "Revisa mensajes" });

    expect(await askPanelAction("¿Qué reviso?")).toEqual({ ok: true, text: "Revisa mensajes" });
    const [question, facts, activity] = askPanelMock.mock.calls[0];
    expect(question).toBe("¿Qué reviso?");
    expect(facts).toMatchObject({ unreadMessages: 3, seoScore: 80, approvedSales: 2 });
    expect(activity).toHaveLength(15);
    expect(activity[0]).toEqual({
      action: "acción 0",
      entity: "proyecto",
      at: "2026-12-02T10:00:00.000Z",
    });
    expect(JSON.stringify(askPanelMock.mock.calls)).not.toContain("DETALLE SECRETO");
    expect(JSON.stringify(askPanelMock.mock.calls)).not.toContain("admin@pegm.cl");
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.panel_question", detail: "12 caracteres" }),
    );
    expect(JSON.stringify(auditMock.mock.calls)).not.toContain("¿Qué reviso?");
  });

  it("audita el fallo del proveedor", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    askPanelMock.mockResolvedValueOnce({ ok: false, error: "failed" });
    await askPanelAction("hola");
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.panel_question_error" }),
    );
  });
});
