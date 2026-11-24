import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const generateAiSuggestionsMock = vi.fn();
const applySuggestionMock = vi.fn();
const rejectSuggestionMock = vi.fn();
const auditMock = vi.fn();
const updateTagsMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (u: string) => redirectMock(u) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }));
vi.mock("@/db", () => ({ getDb: async () => ({}) }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/ai-suggestions", () => ({
  generateAiSuggestions: (...args: unknown[]) => generateAiSuggestionsMock(...args),
  applySuggestion: (...args: unknown[]) => applySuggestionMock(...args),
  rejectSuggestion: (...args: unknown[]) => rejectSuggestionMock(...args),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/revalidate-web", () => ({
  updateTagsWithWebhook: (...tags: unknown[]) => updateTagsMock(...tags),
}));

import { applySuggestionAction, generateSuggestions, rejectSuggestionAction } from "./suggestions";

function formId(id: string) {
  const fd = new FormData();
  fd.set("id", id);
  return fd;
}

describe("actions/suggestions", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("maneja generación no configurada, fallida y exitosa", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    generateAiSuggestionsMock.mockResolvedValueOnce({ configured: false });
    await expect(generateSuggestions()).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?error=unconfigured",
    );

    generateAiSuggestionsMock.mockRejectedValueOnce(new Error("LLM 503"));
    await expect(generateSuggestions()).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?error=generate",
    );
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "ai.suggestions_error" }),
    );

    generateAiSuggestionsMock.mockResolvedValueOnce({
      configured: true,
      created: 4,
      rejected: 1,
      skippedPending: 0,
    });
    await expect(generateSuggestions()).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?generated=4",
    );
    errSpy.mockRestore();
  });

  it("aplica sugerencia válida, maneja deriva (stale) y descarta sugerencias", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    applySuggestionMock.mockResolvedValueOnce({ ok: false, reason: "stale" });
    await expect(applySuggestionAction(formId("12"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?stale=1",
    );
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "ai.suggestion_stale" }),
    );

    applySuggestionMock.mockResolvedValueOnce({
      ok: true,
      target: "projects",
      field: "summary",
      title: "Flotación",
      before: "Viejo",
      after: "Nuevo",
    });
    await expect(applySuggestionAction(formId("13"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?applied=1",
    );
    expect(updateTagsMock).toHaveBeenCalledWith("projects");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/proyectos");

    rejectSuggestionMock.mockResolvedValueOnce({
      ok: true,
      target: "settings",
      field: "tagline",
      title: "Tagline",
    });
    await expect(rejectSuggestionAction(formId("14"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/sugerencias?rejected=1",
    );
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "ai.suggestion_rejected" }),
    );
  });
});
