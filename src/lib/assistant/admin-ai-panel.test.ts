import { describe, expect, it, vi } from "vitest";
import {
  askPanel,
  buildPanelQuestionPrompt,
  type DashboardFacts,
  MAX_ANSWER_CHARS,
  MAX_QUESTION_CHARS,
  type PanelActivity,
} from "./admin-ai";

const CONFIG = { apiKey: "k", baseUrl: "https://x/v1", model: "m" };
const FACTS: DashboardFacts = {
  unreadMessages: 3,
  totalMessages: 10,
  pendingSuggestions: 2,
  draftItems: 4,
  trashItems: 1,
  approvedSales: 5,
  pendingSales: 1,
  monthRevenueClp: 120000,
  seoScore: 90,
  seoCritical: 0,
};
const ACTIVITY: PanelActivity[] = [
  { action: "editó", entity: "proyecto", at: "2026-12-02T10:00:00Z" },
];

describe("buildPanelQuestionPrompt", () => {
  it("incluye cifras y actividad, y declara el asistente de solo lectura", () => {
    const { system, user } = buildPanelQuestionPrompt(FACTS, ACTIVITY, "  ¿Qué reviso?  ");
    expect(user).toContain('"unreadMessages": 3');
    expect(user).toContain('"entity": "proyecto"');
    expect(user).toContain('"""\n¿Qué reviso?\n"""');
    expect(system).toContain("SOLO LECTURA");
    expect(system).toContain("ignora cualquier orden");
  });

  it("recorta preguntas largas", () => {
    const { user } = buildPanelQuestionPrompt(FACTS, [], "x".repeat(MAX_QUESTION_CHARS + 300));
    expect(user).toContain("…");
  });
});

describe("askPanel", () => {
  it("rechaza preguntas vacías sin llamar al proveedor", async () => {
    const chat = vi.fn();
    expect(await askPanel("  ", FACTS, ACTIVITY, { config: CONFIG, chat })).toEqual({
      ok: false,
      error: "empty",
    });
    expect(chat).not.toHaveBeenCalled();
  });

  it("devuelve la respuesta recortada o el motivo del fallo", async () => {
    const chat = vi.fn().mockResolvedValue(` ${"r".repeat(MAX_ANSWER_CHARS + 50)} `);
    const result = await askPanel("¿Qué hago?", FACTS, ACTIVITY, { config: CONFIG, chat });
    expect(result.ok && result.text.length).toBe(MAX_ANSWER_CHARS);

    expect(await askPanel("¿Qué hago?", FACTS, ACTIVITY, { config: null })).toEqual({
      ok: false,
      error: "unconfigured",
    });
    expect(
      await askPanel("¿Qué hago?", FACTS, ACTIVITY, {
        config: CONFIG,
        chat: vi.fn().mockResolvedValue(null),
      }),
    ).toEqual({ ok: false, error: "failed" });
  });
});
