import { describe, expect, it } from "vitest";
import { ASSISTANT_ROLE_LIST, composeSystemInstruction, modelForAssistantSpeed } from "./roles";

describe("assistant roles y selección de modelo", () => {
  it("expone tres roles diferenciados para el chatbot", () => {
    expect(ASSISTANT_ROLE_LIST.map((r) => r.id)).toEqual(["portfolio", "tutor", "recruiter"]);
  });

  it("selecciona gemini-4-hydrogen por defecto y gemini-3.1-flash-lite en modo rápido", () => {
    expect(modelForAssistantSpeed("standard")).toBe("gemini-4-hydrogen");
    expect(modelForAssistantSpeed("fast")).toBe("gemini-3.1-flash-lite");
  });

  it("compone la systemInstruction agregando el rol activo en español o inglés", () => {
    const esInstruction = composeSystemInstruction({
      role: "tutor",
      brief: "BRIEF BASE",
      english: false,
    });
    expect(esInstruction).toContain("BRIEF BASE");
    expect(esInstruction).toContain("TUTOR DE INGENIERÍA METALÚRGICA");

    const enInstruction = composeSystemInstruction({
      role: "recruiter",
      brief: "BASE BRIEF",
      english: true,
    });
    expect(enInstruction).toContain("BASE BRIEF");
    expect(enInstruction).toContain("RECRUITER BRIEFING ASSISTANT");
  });
});
