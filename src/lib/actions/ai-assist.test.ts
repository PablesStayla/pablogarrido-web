import { afterEach, describe, expect, it, vi } from "vitest";

const requireAdminSessionMock = vi.fn();
const assistMessageMock = vi.fn();
const summarizeDashboardMock = vi.fn();
const purchaseStatsMock = vi.fn();
const seoReportMock = vi.fn();
const auditMock = vi.fn();
const selectResult: { rows: Array<{ body: string }> } = { rows: [] };

vi.mock("@/lib/admin-session", () => ({ requireAdminSession: () => requireAdminSessionMock() }));
vi.mock("@/lib/assistant/admin-ai", () => ({
  MAX_FIELD_CHARS: 4000,
  MAX_QUESTION_CHARS: 500,
  improveText: vi.fn(),
  assistMessage: (...args: unknown[]) => assistMessageMock(...args),
  summarizeDashboard: (...args: unknown[]) => summarizeDashboardMock(...args),
}));
vi.mock("@/lib/data", () => ({
  adminDashboardStats: async () => ({ unreadMessages: 3, messages: 10 }),
  adminDraftCounts: async () => ({ projects: 1, courses: 2, templates: 3 }),
  adminPendingSuggestionCount: async () => 4,
  adminTrashCount: async () => 5,
  adminPurchaseStats: () => purchaseStatsMock(),
  adminSeoAuditReport: () => seoReportMock(),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/db", () => ({
  getDb: async () => ({
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => selectResult.rows }) }),
    }),
  }),
}));

import { assistMessageAction, summarizeDashboardAction } from "./ai-assist";

describe("actions/ai-assist: mensajes", () => {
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

describe("actions/ai-assist: dashboard", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("envía solo cifras agregadas y audita el resultado", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    purchaseStatsMock.mockResolvedValue({
      approved: 2,
      pending: 1,
      revenueClp: 9,
      monthRevenueClp: 5000,
    });
    seoReportMock.mockResolvedValue({ score: 88, summary: { critical: 1, warning: 2 } });
    summarizeDashboardMock.mockResolvedValue({ ok: true, text: "Todo en orden" });

    expect(await summarizeDashboardAction()).toEqual({ ok: true, text: "Todo en orden" });
    expect(summarizeDashboardMock).toHaveBeenCalledWith({
      unreadMessages: 3,
      totalMessages: 10,
      pendingSuggestions: 4,
      draftItems: 6,
      trashItems: 5,
      approvedSales: 2,
      pendingSales: 1,
      monthRevenueClp: 5000,
      seoScore: 88,
      seoCritical: 1,
    });
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.dashboard_summary" }),
    );
  });

  it("tolera ventas y SEO caídos y audita el fallo", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    purchaseStatsMock.mockRejectedValue(new Error("db"));
    seoReportMock.mockRejectedValue(new Error("db"));
    summarizeDashboardMock.mockResolvedValue({ ok: false, error: "failed" });

    await summarizeDashboardAction();
    expect(summarizeDashboardMock).toHaveBeenCalledWith(
      expect.objectContaining({
        approvedSales: 0,
        monthRevenueClp: 0,
        seoScore: null,
        seoCritical: null,
      }),
    );
    expect(auditMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: "ai.dashboard_summary_error" }),
    );
  });
});
