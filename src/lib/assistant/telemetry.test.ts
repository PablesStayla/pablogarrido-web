import { describe, expect, it } from "vitest";
import { calcularAsistente } from "@/lib/analytics/report";
import { sanitizeTelemetryPath } from "@/lib/assistant/telemetry";

describe("sanitizeTelemetryPath", () => {
  it("acepta rutas válidas y descarta hashes o cadenas maliciosas", () => {
    expect(sanitizeTelemetryPath("/cursos/flotacion#temario")).toBe("/cursos/flotacion");
    expect(sanitizeTelemetryPath("https://evil.com")).toBe("/");
    expect(sanitizeTelemetryPath(null)).toBe("/");
    expect(sanitizeTelemetryPath("/ruta?email=a@b.com")).toBe("/");
  });
});

describe("calcularAsistente", () => {
  it("calcula tasa de utilidad y suma fallbacks por ruta", () => {
    const summary = calcularAsistente(
      [
        { label: "up", value: 9 },
        { label: "down", value: 3 },
      ],
      [
        { label: "/cursos", value: 4 },
        { label: "/proyectos", value: 2 },
      ],
    );
    expect(summary.helpful).toBe(9);
    expect(summary.unhelpful).toBe(3);
    expect(summary.totalFeedback).toBe(12);
    expect(summary.helpfulRate).toBe(75);
    expect(summary.fallbacks).toBe(6);
    expect(summary.topFallbackPages).toHaveLength(2);
  });

  it("devuelve tasa nula sin votos", () => {
    const empty = calcularAsistente([], []);
    expect(empty.helpfulRate).toBeNull();
    expect(empty.totalFeedback).toBe(0);
    expect(empty.fallbacks).toBe(0);
  });
});
